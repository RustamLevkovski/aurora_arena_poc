import { Injectable, computed, signal } from '@angular/core';
import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import {
  Auth,
  GoogleAuthProvider,
  User,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  Firestore,
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import {
  Database,
  getDatabase,
  limitToLast,
  onValue,
  push,
  query as rtdbQuery,
  ref as rtdbRef,
  set as rtdbSet,
} from 'firebase/database';
import {
  FirebaseStorage,
  getDownloadURL,
  getStorage,
  ref as storageRef,
  uploadBytes,
} from 'firebase/storage';
import { FIREBASE_CONFIG } from './firebase.config';
import { Question, TelemetryEvent, UserRole } from '../models/aurora.models';

export interface FirebaseNotePayload {
  id: number;
  tag: string;
  style: 'paper' | 'sticky';
  title: string;
  date: string;
  body: string;
  code?: string;
}

export interface CohortMemberRecord {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  readinessScore: number;
  weakestTopic: string;
  cohort: string;
  locked?: boolean;
  latestMentorNote?: string;
  latestMentorScore?: number;
  latestMentorName?: string;
}

export interface AuditLogRecord {
  id: string;
  actorEmail: string;
  actorRole: UserRole;
  action: string;
  target: string;
  details: string;
  createdAtIso: string;
}

@Injectable({ providedIn: 'root' })
export class FirebaseService {
  readonly app: FirebaseApp;
  readonly auth: Auth;
  readonly firestore: Firestore;
  readonly rtdb: Database;
  readonly storage: FirebaseStorage;

  readonly firebaseUser = signal<User | null>(null);
  readonly userRole = signal<UserRole>('CANDIDATE');
  readonly authReady = signal<boolean>(false);
  readonly isAuthenticated = computed(() => this.firebaseUser() !== null);
  readonly lastSyncStatus = signal<string>('Firebase Connected (Spark Free Tier)');

  private resolveAuthReady!: (user: User | null) => void;
  private readonly authReadyPromise: Promise<User | null>;
  private authResolved = false;

  constructor() {
    this.app = getApps().length ? getApps()[0] : initializeApp(FIREBASE_CONFIG);
    this.auth = getAuth(this.app);
    this.firestore = getFirestore(this.app);
    this.rtdb = getDatabase(this.app);
    this.storage = getStorage(this.app);

    this.authReadyPromise = new Promise<User | null>((resolve) => {
      this.resolveAuthReady = resolve;
    });

    onAuthStateChanged(this.auth, async (user) => {
      this.firebaseUser.set(user);
      if (user) {
        await this.loadOrCreateUserProfile(user);
      } else {
        this.userRole.set('CANDIDATE');
      }
      this.authReady.set(true);
      if (!this.authResolved) {
        this.authResolved = true;
        this.resolveAuthReady(user);
      }
    });
  }

  waitForAuthReady(): Promise<User | null> {
    if (this.authResolved) {
      return Promise.resolve(this.firebaseUser());
    }
    return this.authReadyPromise;
  }

  hasRole(roles: UserRole[]): boolean {
    return this.isAuthenticated() && roles.includes(this.userRole());
  }

  // ==================== 1. FIREBASE AUTH ====================
  async signInWithEmail(email: string, password: string): Promise<User> {
    const cred = await signInWithEmailAndPassword(this.auth, email, password);
    await this.loadOrCreateUserProfile(cred.user);
    return cred.user;
  }

  async registerWithEmail(
    email: string,
    password: string,
    displayName: string,
    role: UserRole = 'CANDIDATE',
  ): Promise<User> {
    const cred = await createUserWithEmailAndPassword(this.auth, email, password);
    if (displayName.trim()) {
      await updateProfile(cred.user, { displayName: displayName.trim() });
    }
    await this.syncUserProfile(cred.user, displayName.trim(), undefined, role);
    this.userRole.set(role);
    return cred.user;
  }

  async signInWithGoogle(): Promise<User> {
    const provider = new GoogleAuthProvider();
    const cred = await signInWithPopup(this.auth, provider);
    await this.loadOrCreateUserProfile(cred.user);
    return cred.user;
  }

  async sendPasswordReset(email: string): Promise<void> {
    await sendPasswordResetEmail(this.auth, email);
  }

  async signOutUser(): Promise<void> {
    await signOut(this.auth);
    this.userRole.set('CANDIDATE');
  }

  // ==================== 2. CLOUD FIRESTORE ====================
  private async loadOrCreateUserProfile(user: User): Promise<void> {
    try {
      const ref = doc(this.firestore, 'users', user.uid);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const data = snap.data() as Record<string, any>;
        const role = (data['role'] as UserRole) || 'CANDIDATE';
        this.userRole.set(role);
        this.lastSyncStatus.set(`Profile loaded (${role})`);
      } else {
        await this.syncUserProfile(user, undefined, 0, 'CANDIDATE');
        this.userRole.set('CANDIDATE');
      }
    } catch {
      this.userRole.set('CANDIDATE');
    }
  }

  async syncUserProfile(
    user: User,
    overrideName?: string,
    readinessScore?: number,
    role?: UserRole,
  ): Promise<void> {
    try {
      const userDoc = doc(this.firestore, 'users', user.uid);
      await setDoc(
        userDoc,
        {
          name: overrideName || user.displayName || user.email?.split('@')[0] || 'Candidate',
          email: user.email || '',
          role: role || this.userRole() || 'CANDIDATE',
          avatarUrl: user.photoURL || '',
          ...(typeof readinessScore === 'number' ? { readinessScore } : {}),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
      if (role) {
        this.userRole.set(role);
      }
      this.lastSyncStatus.set('Firestore profile synced');
    } catch {
      // Offline fallback
    }
  }

  async updateUserRole(uid: string, role: UserRole): Promise<void> {
    const userDoc = doc(this.firestore, 'users', uid);
    await setDoc(userDoc, { role, updatedAt: serverTimestamp() }, { merge: true });
    if (this.firebaseUser()?.uid === uid) {
      this.userRole.set(role);
    }
    await this.writeAuditLog('ROLE_CHANGE', uid, `Updated role to ${role}`);
    this.lastSyncStatus.set(`Role updated to ${role}`);
  }

  async setUserLocked(uid: string, locked: boolean): Promise<void> {
    await setDoc(doc(this.firestore, 'users', uid), { locked, updatedAt: serverTimestamp() }, { merge: true });
    await this.writeAuditLog(locked ? 'ACCOUNT_LOCKED' : 'ACCOUNT_UNLOCKED', uid, `Account ${locked ? 'locked' : 'unlocked'} by admin`);
  }

  async revokeUserSession(uid: string, targetEmail: string): Promise<void> {
    await rtdbSet(rtdbRef(this.rtdb, `revoked/${uid}`), {
      revokedAt: Date.now(),
      revokedBy: this.firebaseUser()?.email || 'admin',
    });
    await this.writeAuditLog('SESSION_REVOKED', targetEmail || uid, 'Immediate RTDB token/session revocation triggered');
  }

  async loadAllRegisteredUsers(): Promise<CohortMemberRecord[]> {
    try {
      const snap = await getDocs(collection(this.firestore, 'users'));
      return snap.docs.map((d) => {
        const v = d.data() as Record<string, any>;
        return {
          id: d.id,
          name: String(v['name'] || 'Candidate'),
          email: String(v['email'] || ''),
          role: (v['role'] as UserRole) || 'CANDIDATE',
          readinessScore: Number(v['readinessScore'] || 0),
          weakestTopic: String(v['weakestTopic'] || '—'),
          cohort: String(v['cohort'] || 'C-01'),
          locked: Boolean(v['locked']),
          latestMentorNote: v['latestMentorNote'] ? String(v['latestMentorNote']) : undefined,
          latestMentorScore: typeof v['latestMentorScore'] === 'number' ? v['latestMentorScore'] : undefined,
          latestMentorName: v['latestMentorName'] ? String(v['latestMentorName']) : undefined,
        };
      });
    } catch {
      return [];
    }
  }

  async saveMentorFeedback(targetUid: string, targetName: string, score: number, note: string): Promise<void> {
    const mentor = this.firebaseUser();
    const mentorName = mentor?.displayName || mentor?.email || 'Mentor';
    const createdAtIso = new Date().toISOString();

    await addDoc(collection(this.firestore, 'users', targetUid, 'mentorFeedback'), {
      mentorUid: mentor?.uid || 'mentor',
      mentorName,
      score,
      note,
      createdAtIso,
      createdAt: serverTimestamp(),
    });

    await setDoc(
      doc(this.firestore, 'users', targetUid),
      {
        latestMentorNote: note,
        latestMentorScore: score,
        latestMentorName: mentorName,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );

    await this.writeAuditLog('MENTOR_FEEDBACK', targetName, `KC Score ${score}/5: ${note.slice(0, 80)}`);
    this.lastSyncStatus.set(`Feedback saved for ${targetName}`);
  }

  async loadMyLatestMentorFeedback(): Promise<{ score: number; note: string; mentorName: string } | null> {
    const user = this.firebaseUser();
    if (!user) return null;
    try {
      const snap = await getDoc(doc(this.firestore, 'users', user.uid));
      if (!snap.exists()) return null;
      const v = snap.data() as Record<string, any>;
      if (!v['latestMentorNote']) return null;
      return {
        score: Number(v['latestMentorScore'] || 0),
        note: String(v['latestMentorNote']),
        mentorName: String(v['latestMentorName'] || 'Mentor'),
      };
    } catch {
      return null;
    }
  }

  async updateQuestionStatus(questionId: string, status: 'DRAFT' | 'PUBLISHED'): Promise<void> {
    await setDoc(doc(this.firestore, 'questions', questionId), { status, updatedAt: serverTimestamp() }, { merge: true });
    await this.writeAuditLog('QUESTION_STATUS', questionId, `Question set to ${status}`);
  }

  async writeAuditLog(action: string, target: string, details: string): Promise<void> {
    try {
      const actor = this.firebaseUser();
      await addDoc(collection(this.firestore, 'auditLogs'), {
        actorEmail: actor?.email || 'system',
        actorRole: this.userRole(),
        action,
        target,
        details,
        createdAtIso: new Date().toISOString(),
        createdAt: serverTimestamp(),
      });
    } catch {}
  }

  async loadAuditLogs(): Promise<AuditLogRecord[]> {
    try {
      const q = query(collection(this.firestore, 'auditLogs'), orderBy('createdAt', 'desc'));
      const snap = await getDocs(q);
      return snap.docs.slice(0, 40).map((d) => {
        const v = d.data() as Record<string, any>;
        return {
          id: d.id,
          actorEmail: String(v['actorEmail'] || 'system'),
          actorRole: (v['actorRole'] as UserRole) || 'ADMIN',
          action: String(v['action'] || 'EVENT'),
          target: String(v['target'] || '—'),
          details: String(v['details'] || ''),
          createdAtIso: String(v['createdAtIso'] || ''),
        };
      });
    } catch {
      return [];
    }
  }

  async loadCohortMembers(): Promise<CohortMemberRecord[]> {
    try {
      const snap = await getDocs(collection(this.firestore, 'cohorts', 'C-01', 'members'));
      return snap.docs.map((d) => {
        const v = d.data() as Record<string, any>;
        return {
          id: d.id,
          name: String(v['name'] || 'Candidate'),
          email: String(v['email'] || ''),
          role: (v['role'] as UserRole) || 'CANDIDATE',
          readinessScore: Number(v['readinessScore'] || 0),
          weakestTopic: String(v['weakestTopic'] || 'Security'),
          cohort: String(v['cohort'] || 'C-01'),
        };
      });
    } catch {
      return [];
    }
  }

  async loadFirestoreQuestions(): Promise<Question[]> {
    try {
      const snap = await getDocs(collection(this.firestore, 'questions'));
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Question, 'id'>) }));
    } catch {
      return [];
    }
  }

  async saveQuestionToFirestore(question: Question): Promise<void> {
    try {
      await setDoc(doc(this.firestore, 'questions', question.id), {
        ...question,
        updatedAt: serverTimestamp(),
      });
      this.lastSyncStatus.set(`Question "${question.id}" saved to Firestore`);
    } catch {}
  }

  async deleteQuestionFromFirestore(questionId: string): Promise<void> {
    try {
      await deleteDoc(doc(this.firestore, 'questions', questionId));
      this.lastSyncStatus.set(`Question "${questionId}" deleted from Firestore`);
    } catch {}
  }

  async deleteNoteFromFirestore(noteId: number): Promise<void> {
    const user = this.firebaseUser();
    if (!user) return;
    try {
      await deleteDoc(doc(this.firestore, 'users', user.uid, 'notes', String(noteId)));
      this.lastSyncStatus.set('Note deleted from Firestore');
    } catch {}
  }

  async saveStudyPlan(plan: { summary: string; steps: string[]; generatedAt: string; source: string }): Promise<void> {
    const user = this.firebaseUser();
    if (!user) return;
    try {
      await setDoc(doc(this.firestore, 'users', user.uid, 'meta', 'studyPlan'), {
        ...plan,
        updatedAt: serverTimestamp(),
      });
      this.lastSyncStatus.set('Study plan saved to Firestore');
    } catch {}
  }

  async loadStudyPlan(): Promise<{ summary: string; steps: string[]; generatedAt: string; source: string } | null> {
    const user = this.firebaseUser();
    if (!user) return null;
    try {
      const snap = await getDoc(doc(this.firestore, 'users', user.uid, 'meta', 'studyPlan'));
      if (!snap.exists()) return null;
      const v = snap.data() as Record<string, any>;
      return {
        summary: String(v['summary'] || ''),
        steps: Array.isArray(v['steps']) ? v['steps'].map(String) : [],
        generatedAt: String(v['generatedAt'] || ''),
        source: String(v['source'] || 'Aurora'),
      };
    } catch {
      return null;
    }
  }

  async saveQuizAttempt(data: {
    id: string;
    score: number;
    totalQuestions: number;
    correctCount: number;
    topic: string;
    createdAtIso: string;
  }): Promise<void> {
    const user = this.firebaseUser();
    if (!user) return;
    try {
      await setDoc(doc(this.firestore, 'users', user.uid, 'quizAttempts', data.id), {
        ...data,
        createdAt: serverTimestamp(),
      });
      this.lastSyncStatus.set('Quiz attempt saved to Firestore');
    } catch {}
  }

  async loadUserQuizAttempts(): Promise<
    Array<{ id: string; topic: string; percentage: number; totalScore: number; maxScore: number; createdAt: string }>
  > {
    const user = this.firebaseUser();
    if (!user) return [];
    try {
      const snap = await getDocs(collection(this.firestore, 'users', user.uid, 'quizAttempts'));
      return snap.docs.map((d) => {
        const v = d.data() as Record<string, any>;
        return {
          id: String(v['id'] || d.id),
          topic: String(v['topic'] || 'Security'),
          percentage: Number(v['score'] || 0),
          totalScore: Number(v['correctCount'] || 0),
          maxScore: Number(v['totalQuestions'] || 1),
          createdAt: String(v['createdAtIso'] || new Date().toISOString()),
        };
      });
    } catch {
      return [];
    }
  }

  async savePressureSession(data: {
    id: string;
    questionId: string;
    questionTitle: string;
    topic: string;
    round: number;
    transcript: string;
    accuracy: number;
    depth: number;
    clarity: number;
    overallPercent: number;
    overallScore: number;
    matchedKeywords: string[];
    missedKeywords: string[];
    feedback: string;
    followUpQuestion: string;
    createdAtIso: string;
  }): Promise<void> {
    const user = this.firebaseUser();
    if (!user) return;
    try {
      await setDoc(doc(this.firestore, 'users', user.uid, 'pressureSessions', data.id), {
        ...data,
        createdAt: serverTimestamp(),
      });
      this.lastSyncStatus.set('Pressure Room saved to Firestore');
    } catch {}
  }

  async loadUserPressureSessions(): Promise<
    Array<{
      id: string;
      questionId: string;
      questionTitle: string;
      topic: string;
      round: number;
      answer: string;
      accuracy: number;
      depth: number;
      clarity: number;
      overallPercent: number;
      matchedKeywords: string[];
      missedKeywords: string[];
      feedback: string;
      followUpQuestion: string;
      createdAt: string;
    }>
  > {
    const user = this.firebaseUser();
    if (!user) return [];
    try {
      const snap = await getDocs(collection(this.firestore, 'users', user.uid, 'pressureSessions'));
      return snap.docs.map((d) => {
        const v = d.data() as Record<string, any>;
        return {
          id: String(v['id'] || d.id),
          questionId: String(v['questionId'] || ''),
          questionTitle: String(v['questionTitle'] || 'Pressure Room Question'),
          topic: String(v['topic'] || 'Security'),
          round: Number(v['round'] || 1),
          answer: String(v['transcript'] || ''),
          accuracy: Number(v['accuracy'] || 0),
          depth: Number(v['depth'] || 0),
          clarity: Number(v['clarity'] || 0),
          overallPercent: Number(v['overallPercent'] || Math.round((Number(v['overallScore'] || 0) / 5) * 100)),
          matchedKeywords: Array.isArray(v['matchedKeywords']) ? v['matchedKeywords'] : [],
          missedKeywords: Array.isArray(v['missedKeywords']) ? v['missedKeywords'] : [],
          feedback: String(v['feedback'] || ''),
          followUpQuestion: String(v['followUpQuestion'] || ''),
          createdAt: String(v['createdAtIso'] || new Date().toISOString()),
        };
      });
    } catch {
      return [];
    }
  }

  async saveFlashcardProgress(progress: {
    questionId: string;
    status: 'New' | 'Studying' | 'Mastered';
    easyStreak: number;
    lastRating?: 'Hard' | 'Medium' | 'Easy';
    updatedAt: string;
  }): Promise<void> {
    const user = this.firebaseUser();
    if (!user) return;
    try {
      await setDoc(doc(this.firestore, 'users', user.uid, 'flashcards', progress.questionId), {
        ...progress,
        syncedAt: serverTimestamp(),
      });
      this.lastSyncStatus.set('Flashcard progress synced');
    } catch {}
  }

  async loadUserFlashcards(): Promise<
    Record<
      string,
      {
        questionId: string;
        status: 'New' | 'Studying' | 'Mastered';
        easyStreak: number;
        lastRating: 'Hard' | 'Medium' | 'Easy';
        updatedAt: string;
      }
    >
  > {
    const user = this.firebaseUser();
    if (!user) return {};
    try {
      const snap = await getDocs(collection(this.firestore, 'users', user.uid, 'flashcards'));
      const map: Record<string, any> = {};
      for (const d of snap.docs) {
        const v = d.data() as Record<string, any>;
        map[d.id] = {
          questionId: String(v['questionId'] || d.id),
          status: v['status'] === 'Mastered' ? 'Mastered' : v['status'] === 'Studying' ? 'Studying' : 'New',
          easyStreak: Number(v['easyStreak'] || 0),
          lastRating: v['lastRating'] === 'Easy' ? 'Easy' : v['lastRating'] === 'Medium' ? 'Medium' : 'Hard',
          updatedAt: String(v['updatedAt'] || new Date().toISOString()),
        };
      }
      return map;
    } catch {
      return {};
    }
  }

  async saveNote(note: FirebaseNotePayload): Promise<void> {
    const user = this.firebaseUser();
    if (!user) return;
    try {
      await setDoc(doc(this.firestore, 'users', user.uid, 'notes', String(note.id)), {
        title: note.title,
        body: note.body,
        tag: note.tag,
        style: note.style,
        ...(note.code ? { code: note.code } : {}),
        date: note.date,
        updatedAt: serverTimestamp(),
      });
      this.lastSyncStatus.set('Note synced to Firestore');
    } catch {}
  }

  async loadNotes(): Promise<FirebaseNotePayload[] | null> {
    const user = this.firebaseUser();
    if (!user) return null;
    try {
      const q = query(
        collection(this.firestore, 'users', user.uid, 'notes'),
        orderBy('updatedAt', 'desc'),
      );
      const snap = await getDocs(q);
      if (snap.empty) return null;
      return snap.docs.map((d) => {
        const val = d.data() as Record<string, any>;
        return {
          id: Number(d.id) || Date.now(),
          tag: String(val['tag'] || 'angular'),
          style: val['style'] === 'paper' ? 'paper' : 'sticky',
          title: String(val['title'] || ''),
          date: String(val['date'] || 'Synced'),
          body: String(val['body'] || ''),
          code: val['code'] ? String(val['code']) : undefined,
        };
      });
    } catch {
      return null;
    }
  }

  // ==================== 3. SEED MOCK DATA TO FIRESTORE & RTDB ====================
  async seedMockDataToFirebase(questions: Question[]): Promise<{ questions: number; members: number }> {
    let qCount = 0;
    for (const q of questions) {
      await setDoc(doc(this.firestore, 'questions', q.id), {
        ...q,
        updatedAt: serverTimestamp(),
      });
      qCount++;
    }

    const mockMembers: CohortMemberRecord[] = [
      { id: 'usr_ana', name: 'Ana Kovalenko', email: 'ana.kovalenko@epam.com', role: 'CANDIDATE', readinessScore: 78, weakestTopic: 'Security', cohort: 'C-01' },
      { id: 'usr_max', name: 'Max Petrov', email: 'max.petrov@epam.com', role: 'CANDIDATE', readinessScore: 84, weakestTopic: 'Cloud', cohort: 'C-01' },
      { id: 'usr_leo', name: 'Leo D.', email: 'leo.d@epam.com', role: 'CANDIDATE', readinessScore: 61, weakestTopic: 'Databases', cohort: 'C-01' },
      { id: 'usr_ira', name: 'Ira S.', email: 'ira.s@epam.com', role: 'CANDIDATE', readinessScore: 74, weakestTopic: 'RxJS', cohort: 'C-01' },
      { id: 'usr_john', name: 'John Mentor', email: 'john.mentor@epam.com', role: 'MENTOR', readinessScore: 95, weakestTopic: 'None', cohort: 'C-01' },
    ];

    for (const m of mockMembers) {
      await setDoc(doc(this.firestore, 'cohorts', 'C-01', 'members', m.id), {
        ...m,
        updatedAt: serverTimestamp(),
      });
      await rtdbSet(rtdbRef(this.rtdb, `presence/${m.id}`), {
        name: m.name,
        role: m.role,
        readinessScore: m.readinessScore,
        lastSeen: Date.now(),
      });
    }

    await this.pushTelemetryEvent({
      id: 'seed_' + Date.now().toString(16),
      timestamp: new Date().toLocaleTimeString(),
      method: 'POST',
      path: '/firebase/seed',
      status: 201,
      durationMs: 142,
      badge: 'DB SEEDED',
      severity: 'success',
      details: `Seeded ${qCount} questions & ${mockMembers.length} cohort members to Firestore + RTDB`,
    });

    this.lastSyncStatus.set(`Seeded ${qCount} questions & ${mockMembers.length} members`);
    return { questions: qCount, members: mockMembers.length };
  }

  // ==================== 4. REALTIME DATABASE ====================
  async pushTelemetryEvent(event: TelemetryEvent): Promise<void> {
    try {
      const listRef = rtdbRef(this.rtdb, 'xray/events');
      await push(listRef, {
        ...event,
        uid: this.firebaseUser()?.uid || 'guest',
        createdAt: Date.now(),
      });
    } catch {}
  }

  subscribeTelemetry(onEvents: (events: TelemetryEvent[]) => void): () => void {
    try {
      const recentRef = rtdbQuery(rtdbRef(this.rtdb, 'xray/events'), limitToLast(25));
      return onValue(recentRef, (snapshot) => {
        const raw = snapshot.val() as Record<string, TelemetryEvent> | null;
        if (!raw) return;
        const items = Object.values(raw).reverse();
        onEvents(items);
      });
    } catch {
      return () => {};
    }
  }

  async updatePresence(readinessScore: number): Promise<void> {
    const user = this.firebaseUser();
    if (!user) return;
    try {
      await rtdbSet(rtdbRef(this.rtdb, `presence/${user.uid}`), {
        name: user.displayName || user.email?.split('@')[0] || 'Candidate',
        role: this.userRole(),
        readinessScore,
        lastSeen: Date.now(),
      });
    } catch {}
  }

  // ==================== 4B. LIVE BLITZ QUIZ (RTDB) ====================
  async createBlitzRoom(code: string, hostName: string, questionIds: string[]): Promise<void> {
    await rtdbSet(rtdbRef(this.rtdb, `blitz/${code}`), {
      code,
      hostName,
      status: 'lobby',
      currentIndex: 0,
      questionIds,
      createdAt: Date.now(),
      players: {},
    });
  }

  async joinBlitzRoom(code: string, playerId: string, nickname: string): Promise<void> {
    await rtdbSet(rtdbRef(this.rtdb, `blitz/${code}/players/${playerId}`), {
      id: playerId,
      nickname,
      score: 0,
      answered: {},
      joinedAt: Date.now(),
    });
  }

  async setBlitzState(code: string, status: 'lobby' | 'question' | 'finished', currentIndex: number): Promise<void> {
    await rtdbSet(rtdbRef(this.rtdb, `blitz/${code}/status`), status);
    await rtdbSet(rtdbRef(this.rtdb, `blitz/${code}/currentIndex`), currentIndex);
  }

  async submitBlitzScore(code: string, playerId: string, qIndex: number, newScore: number): Promise<void> {
    await rtdbSet(rtdbRef(this.rtdb, `blitz/${code}/players/${playerId}/score`), newScore);
    await rtdbSet(rtdbRef(this.rtdb, `blitz/${code}/players/${playerId}/answered/q_${qIndex}`), true);
  }

  subscribeBlitzRoom(code: string, onRoom: (room: any | null) => void): () => void {
    try {
      return onValue(rtdbRef(this.rtdb, `blitz/${code}`), (snap) => {
        onRoom(snap.val());
      });
    } catch {
      return () => {};
    }
  }

  // ==================== 5. CLOUD STORAGE (WITH SPARK FALLBACK) ====================
  async uploadAvatar(file: File): Promise<{ url: string; source: 'cloud-storage' | 'local-fallback' }> {
    const user = this.firebaseUser();
    if (user) {
      try {
        const path = `avatars/${user.uid}/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
        const fileRef = storageRef(this.storage, path);
        await uploadBytes(fileRef, file);
        const url = await getDownloadURL(fileRef);
        await updateProfile(user, { photoURL: url });
        await this.syncUserProfile(user);
        this.lastSyncStatus.set('Avatar uploaded to Cloud Storage');
        return { url, source: 'cloud-storage' };
      } catch {}
    }

    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });
    try {
      localStorage.setItem('aurora_avatar_fallback', dataUrl);
    } catch {}
    this.lastSyncStatus.set('Avatar saved locally (Spark Storage fallback)');
    return { url: dataUrl, source: 'local-fallback' };
  }
}
