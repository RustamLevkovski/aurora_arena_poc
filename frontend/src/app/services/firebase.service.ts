import { Injectable, signal } from '@angular/core';
import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import {
  Auth,
  GoogleAuthProvider,
  User,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  Firestore,
  addDoc,
  collection,
  doc,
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
import { TelemetryEvent } from '../models/aurora.models';

export interface FirebaseNotePayload {
  id: number;
  tag: string;
  style: 'paper' | 'sticky';
  title: string;
  date: string;
  body: string;
  code?: string;
}

@Injectable({ providedIn: 'root' })
export class FirebaseService {
  readonly app: FirebaseApp;
  readonly auth: Auth;
  readonly firestore: Firestore;
  readonly rtdb: Database;
  readonly storage: FirebaseStorage;

  readonly firebaseUser = signal<User | null>(null);
  readonly authReady = signal<boolean>(false);
  readonly lastSyncStatus = signal<string>('Firebase Connected (Spark Free Tier)');

  constructor() {
    this.app = getApps().length ? getApps()[0] : initializeApp(FIREBASE_CONFIG);
    this.auth = getAuth(this.app);
    this.firestore = getFirestore(this.app);
    this.rtdb = getDatabase(this.app);
    this.storage = getStorage(this.app);

    onAuthStateChanged(this.auth, (user) => {
      this.firebaseUser.set(user);
      this.authReady.set(true);
      if (user) {
        void this.syncUserProfile(user);
      }
    });
  }

  // ==================== 1. FIREBASE AUTH ====================
  async signInWithEmail(email: string, password: string): Promise<User> {
    const cred = await signInWithEmailAndPassword(this.auth, email, password);
    return cred.user;
  }

  async registerWithEmail(email: string, password: string, displayName: string): Promise<User> {
    const cred = await createUserWithEmailAndPassword(this.auth, email, password);
    if (displayName.trim()) {
      await updateProfile(cred.user, { displayName: displayName.trim() });
    }
    await this.syncUserProfile(cred.user, displayName.trim());
    return cred.user;
  }

  async signInWithGoogle(): Promise<User> {
    const provider = new GoogleAuthProvider();
    const cred = await signInWithPopup(this.auth, provider);
    return cred.user;
  }

  async signOutUser(): Promise<void> {
    await signOut(this.auth);
  }

  // ==================== 2. CLOUD FIRESTORE ====================
  async syncUserProfile(user: User, overrideName?: string, readinessScore?: number): Promise<void> {
    try {
      const userDoc = doc(this.firestore, 'users', user.uid);
      await setDoc(
        userDoc,
        {
          name: overrideName || user.displayName || user.email?.split('@')[0] || 'Candidate',
          email: user.email || '',
          role: 'CANDIDATE',
          avatarUrl: user.photoURL || '',
          ...(typeof readinessScore === 'number' ? { readinessScore } : {}),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
      this.lastSyncStatus.set('Firestore synced');
    } catch {
      // Offline or rules fallback
    }
  }

  async saveQuizAttempt(data: {
    score: number;
    totalQuestions: number;
    correctCount: number;
    topic: string;
  }): Promise<void> {
    const user = this.firebaseUser();
    if (!user) return;
    try {
      await addDoc(collection(this.firestore, 'users', user.uid, 'quizAttempts'), {
        ...data,
        createdAt: serverTimestamp(),
      });
      this.lastSyncStatus.set('Quiz attempt saved to Firestore');
    } catch {
      // Fallback to localStorage already handled by LocalDbService
    }
  }

  async savePressureSession(data: {
    questionId: string;
    topic: string;
    transcript: string;
    overallScore: number;
  }): Promise<void> {
    const user = this.firebaseUser();
    if (!user) return;
    try {
      await addDoc(collection(this.firestore, 'users', user.uid, 'pressureSessions'), {
        ...data,
        createdAt: serverTimestamp(),
      });
      this.lastSyncStatus.set('Pressure Room saved to Firestore');
    } catch {
      // Fallback to localStorage already handled by LocalDbService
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
    } catch {
      // LocalStorage fallback remains intact
    }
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

  // ==================== 3. REALTIME DATABASE ====================
  async pushTelemetryEvent(event: TelemetryEvent): Promise<void> {
    try {
      const listRef = rtdbRef(this.rtdb, 'xray/events');
      await push(listRef, {
        ...event,
        uid: this.firebaseUser()?.uid || 'guest',
        createdAt: Date.now(),
      });
    } catch {
      // Non-blocking in offline mode
    }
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
        readinessScore,
        lastSeen: Date.now(),
      });
    } catch {
      // Non-blocking
    }
  }

  // ==================== 4. CLOUD STORAGE (WITH SPARK FALLBACK) ====================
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
      } catch {
        // Spark Free Tier without Blaze falls back cleanly to local Data URL
      }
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
