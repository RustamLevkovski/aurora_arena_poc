import { Injectable, computed, effect, signal, untracked } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FirebaseService } from './firebase.service';
import {
  FlashcardProgress,
  LocalDbState,
  PressureSession,
  Question,
  QuizAttempt,
  UserProfile,
} from '../models/aurora.models';

const STORAGE_PREFIX = 'aurora_arena_user_v2_';
export const API_BASE = 'http://localhost:3000/api';

const EMPTY_USER: UserProfile = {
  id: 'guest',
  email: '',
  name: 'Candidate',
  role: 'CANDIDATE',
  accessToken: '',
};

const FALLBACK_QUESTIONS: Question[] = [
  {
    id: 'q-js-1',
    topic: 'JS Core',
    difficulty: 'Easy',
    type: 'OPEN_ENDED',
    title: 'What is JavaScript?',
    referenceAnswer:
      'JavaScript is a high-level, dynamically typed, single-threaded, asynchronous programming language that supports object-oriented and functional programming.',
    rubricKeywords: ['programming language', 'dynamically typed', 'asynchronous', 'object-oriented', 'single-threaded'],
    followUpTemplates: {
      asynchronous: 'How does JavaScript handle asynchronous operations if it is single-threaded?',
      default: 'What is the difference between let, const, and var in JavaScript?',
    },
    status: 'PUBLISHED',
  },
  {
    id: 'q-fe-1',
    topic: 'Frontend',
    difficulty: 'Easy',
    type: 'OPEN_ENDED',
    title: 'What is Angular?',
    referenceAnswer:
      'Angular is a TypeScript-based web framework for building single-page applications using components, dependency injection, routing, and reactive state.',
    rubricKeywords: ['typescript', 'framework', 'components', 'single-page', 'dependency injection'],
    followUpTemplates: {
      components: 'What is the role of a component decorator (@Component) in Angular?',
      default: 'Why does Angular use TypeScript instead of plain JavaScript?',
    },
    status: 'PUBLISHED',
  },
  {
    id: 'q-be-1',
    topic: 'Backend',
    difficulty: 'Easy',
    type: 'OPEN_ENDED',
    title: 'What is a REST API?',
    referenceAnswer:
      'A REST API is a stateless web interface that uses standard HTTP methods (GET, POST, PUT, DELETE) and URLs to read and modify resources, usually returning JSON.',
    rubricKeywords: ['http', 'stateless', 'get', 'post', 'json', 'resources'],
    followUpTemplates: {
      stateless: 'What does "stateless" mean in a REST API?',
      default: 'What is the difference between HTTP PUT and HTTP PATCH?',
    },
    status: 'PUBLISHED',
  },
  {
    id: 'q-db-1',
    topic: 'Databases',
    difficulty: 'Easy',
    type: 'OPEN_ENDED',
    title: 'What is the difference between SQL and NoSQL databases?',
    referenceAnswer:
      'SQL databases are relational with fixed table schemas and ACID transactions, while NoSQL databases use flexible schemas like documents or key-value pairs for horizontal scaling.',
    rubricKeywords: ['relational', 'schema', 'tables', 'flexible', 'documents', 'scaling'],
    followUpTemplates: {
      schema: 'When would you prefer a relational SQL database over a NoSQL document database?',
      default: 'What is a database index and why is it useful?',
    },
    status: 'PUBLISHED',
  },
  {
    id: 'q-sec-1',
    topic: 'Security',
    difficulty: 'Easy',
    type: 'OPEN_ENDED',
    title: 'What is JWT (JSON Web Token)?',
    referenceAnswer:
      'A JWT is a compact, signed token with a header, payload, and signature used to securely transmit user identity and claims for stateless authentication.',
    rubricKeywords: ['token', 'signed', 'header', 'payload', 'signature', 'authentication'],
    followUpTemplates: {
      signature: 'Why should you never store sensitive secrets inside a JWT payload?',
      default: 'Where is the safest place to store a refresh token in a browser?',
    },
    status: 'PUBLISHED',
  },
  {
    id: 'q-quiz-1',
    topic: 'JS Core',
    difficulty: 'Easy',
    type: 'SINGLE_CHOICE',
    title: 'Which keyword declares a block-scoped variable that cannot be reassigned in JavaScript?',
    options: [
      { id: 'A', text: 'var' },
      { id: 'B', text: 'const' },
      { id: 'C', text: 'function' },
      { id: 'D', text: 'let' },
    ],
    correctOptionIds: ['B'],
    explanation: 'const declares a block-scoped binding that cannot be reassigned after initialization.',
    rubricKeywords: ['const', 'block-scoped'],
    status: 'PUBLISHED',
  },
  {
    id: 'q-quiz-2',
    topic: 'Frontend',
    difficulty: 'Easy',
    type: 'MULTIPLE_CHOICE',
    title: 'Which of the following are core building blocks of Angular?',
    options: [
      { id: 'A', text: 'Components' },
      { id: 'B', text: 'Services & Dependency Injection' },
      { id: 'C', text: 'SQL Stored Procedures' },
      { id: 'D', text: 'Router' },
    ],
    correctOptionIds: ['A', 'B', 'D'],
    explanation: 'Angular apps are built with Components, Services/DI, and the Router — SQL stored procedures live in a database.',
    rubricKeywords: ['Components', 'Services', 'Router'],
    status: 'PUBLISHED',
  },
  {
    id: 'q-quiz-3',
    topic: 'Backend',
    difficulty: 'Easy',
    type: 'SINGLE_CHOICE',
    title: 'Which HTTP method is used to retrieve data without modifying server state?',
    options: [
      { id: 'A', text: 'POST' },
      { id: 'B', text: 'GET' },
      { id: 'C', text: 'DELETE' },
      { id: 'D', text: 'PATCH' },
    ],
    correctOptionIds: ['B'],
    explanation: 'GET is a safe, idempotent HTTP method used to read resources without side effects.',
    rubricKeywords: ['GET', 'HTTP'],
    status: 'PUBLISHED',
  },
  {
    id: 'q-quiz-4',
    topic: 'Security',
    difficulty: 'Easy',
    type: 'MULTIPLE_CHOICE',
    title: 'Which practices help keep web authentication secure?',
    options: [
      { id: 'A', text: 'Use HTTPS' },
      { id: 'B', text: 'Hash passwords before storing them' },
      { id: 'C', text: 'Store plain-text passwords in localStorage' },
      { id: 'D', text: 'Use short-lived access tokens' },
    ],
    correctOptionIds: ['A', 'B', 'D'],
    explanation: 'HTTPS, salted password hashing, and short-lived tokens protect credentials; never store plain-text passwords in localStorage.',
    rubricKeywords: ['HTTPS', 'hash', 'short-lived'],
    status: 'PUBLISHED',
  },
];

@Injectable({ providedIn: 'root' })
export class LocalDbService {
  private activeUid = 'guest';
  private readonly state = signal<LocalDbState>(this.createEmptyState(EMPTY_USER));

  readonly currentUser = computed(() => this.state().currentUser);
  readonly questions = computed(() => this.state().questions);
  readonly flashcardProgress = computed(() => this.state().flashcardProgress);
  readonly quizAttempts = computed(() => this.state().quizAttempts);
  readonly pressureSessions = computed(() => this.state().pressureSessions);

  readonly hasAnyProgress = computed(
    () =>
      Object.keys(this.flashcardProgress()).length > 0 ||
      this.quizAttempts().length > 0 ||
      this.pressureSessions().length > 0,
  );

  readonly topicScores = computed(() => {
    const topics = ['JS Core', 'Frontend', 'Backend', 'Databases', 'Security'];
    const base: Record<string, number[]> = {};
    topics.forEach((t) => (base[t] = []));

    for (const q of this.questions()) {
      const prog = this.flashcardProgress()[q.id];
      if (prog && base[q.topic]) {
        base[q.topic].push(
          prog.status === 'Mastered' ? 100 : prog.status === 'Studying' ? 60 : 20,
        );
      }
    }
    for (const qa of this.quizAttempts()) {
      if (base[qa.topic]) base[qa.topic].push(qa.percentage);
    }
    for (const ps of this.pressureSessions()) {
      if (base[ps.topic]) base[ps.topic].push(ps.overallPercent);
    }

    return topics.map((topic) => {
      const vals = base[topic];
      const score =
        vals.length > 0
          ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length)
          : 0;
      return { topic, score };
    });
  });

  // Composite Readiness = 20% Flashcards + 35% Quiz + 45% Pressure Room (normalized across completed pillars)
  readonly readinessBreakdown = computed(() => {
    const fcValues = Object.values(this.flashcardProgress());
    const fcScore =
      fcValues.length > 0
        ? Math.round(
            fcValues.reduce(
              (acc, f) => acc + (f.status === 'Mastered' ? 100 : f.lastRating === 'Medium' ? 65 : 35),
              0,
            ) / fcValues.length,
          )
        : null;

    const quizzes = this.quizAttempts();
    const quizScore =
      quizzes.length > 0
        ? Math.round(
            quizzes.reduce((a, b) => a + b.percentage, 0) / quizzes.length,
          )
        : null;

    const sessions = this.pressureSessions();
    const pressureScore =
      sessions.length > 0
        ? Math.round(
            sessions.reduce((a, b) => a + b.overallPercent, 0) / sessions.length,
          )
        : null;

    let weightedSum = 0;
    let activeWeight = 0;
    let completedPillars = 0;

    if (fcScore !== null) {
      weightedSum += fcScore * 0.2;
      activeWeight += 0.2;
      completedPillars++;
    }
    if (quizScore !== null) {
      weightedSum += quizScore * 0.35;
      activeWeight += 0.35;
      completedPillars++;
    }
    if (pressureScore !== null) {
      weightedSum += pressureScore * 0.45;
      activeWeight += 0.45;
      completedPillars++;
    }

    const overall = activeWeight > 0 ? Math.round(weightedSum / activeWeight) : 0;

    return {
      overall,
      flashcards: fcScore,
      quiz: quizScore,
      pressure: pressureScore,
      completedPillars,
      totalPillars: 3,
    };
  });

  readonly readinessScore = computed(() => this.readinessBreakdown().overall);

  constructor(
    private readonly http: HttpClient,
    private readonly fb: FirebaseService,
  ) {
    // Purge legacy v1 global keys so stale mock state never leaks into real user sessions
    try {
      localStorage.removeItem('aurora_arena_poc_db_v1');
      localStorage.removeItem('aurora_study_notes_v1');
    } catch {}

    this.syncQuestionsFromBackend();
    void this.syncQuestionsFromFirestore();

    // Reactively scope all user progress to the authenticated Firebase UID
    effect(() => {
      const fbUser = this.fb.firebaseUser();
      const role = this.fb.userRole();

      untracked(() => {
        const currentQuestions = this.state().questions;

        if (!fbUser) {
          this.activeUid = 'guest';
          this.state.set({
            ...this.createEmptyState(EMPTY_USER),
            questions: currentQuestions,
          });
          return;
        }

        const profile: UserProfile = {
          id: fbUser.uid,
          email: fbUser.email || '',
          name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Candidate',
          role,
          accessToken: 'firebase_id_token',
        };

        if (this.activeUid !== fbUser.uid) {
          this.activeUid = fbUser.uid;
          const loaded = this.loadFromStorageForUid(fbUser.uid, profile);
          loaded.questions = currentQuestions;
          this.state.set(loaded);
          void this.hydrateUserProgressFromFirestore(fbUser.uid);
        } else {
          this.persist({ ...this.state(), currentUser: profile });
        }
      });
    });
  }

  private createEmptyState(user: UserProfile): LocalDbState {
    return {
      currentUser: user,
      questions: FALLBACK_QUESTIONS,
      flashcardProgress: {},
      quizAttempts: [],
      pressureSessions: [],
    };
  }

  private storageKey(uid: string): string {
    return `${STORAGE_PREFIX}${uid}`;
  }

  private loadFromStorageForUid(uid: string, profile: UserProfile): LocalDbState {
    try {
      const raw = localStorage.getItem(this.storageKey(uid));
      if (raw) {
        const parsed = JSON.parse(raw) as LocalDbState;
        return {
          ...parsed,
          currentUser: profile,
          flashcardProgress: parsed.flashcardProgress || {},
          quizAttempts: Array.isArray(parsed.quizAttempts) ? parsed.quizAttempts : [],
          pressureSessions: Array.isArray(parsed.pressureSessions) ? parsed.pressureSessions : [],
        };
      }
    } catch {
      // ignore corrupted storage
    }
    return this.createEmptyState(profile);
  }

  private async hydrateUserProgressFromFirestore(uid: string): Promise<void> {
    const [flashcards, quizzes, sessions] = await Promise.all([
      this.fb.loadUserFlashcards(),
      this.fb.loadUserQuizAttempts(),
      this.fb.loadUserPressureSessions(),
    ]);
    if (this.activeUid !== uid) return;

    const current = this.state();
    const mergedFlashcards = { ...current.flashcardProgress, ...flashcards };
    const existingQuizIds = new Set(current.quizAttempts.map((q) => q.id));
    const mergedQuizzes = [
      ...current.quizAttempts,
      ...quizzes.filter((q) => !existingQuizIds.has(q.id)),
    ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const existingSessionIds = new Set(current.pressureSessions.map((s) => s.id));
    const mergedSessions = [
      ...current.pressureSessions,
      ...sessions.filter((s) => !existingSessionIds.has(s.id)),
    ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    this.persist({
      ...current,
      flashcardProgress: mergedFlashcards,
      quizAttempts: mergedQuizzes,
      pressureSessions: mergedSessions,
    });
  }

  async syncQuestionsFromFirestore(): Promise<void> {
    const cloudQuestions = await this.fb.loadFirestoreQuestions();
    if (cloudQuestions.length > 0) {
      const existingIds = new Set(cloudQuestions.map((q) => q.id));
      const customLocal = this.state().questions.filter(
        (q) => !existingIds.has(q.id),
      );
      this.state.set({
        ...this.state(),
        questions: [...cloudQuestions, ...customLocal],
      });
    }
  }

  private persist(next: LocalDbState): void {
    this.state.set(next);
    if (this.activeUid && this.activeUid !== 'guest') {
      try {
        localStorage.setItem(this.storageKey(this.activeUid), JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
    }
  }

  syncQuestionsFromBackend(): void {
    this.http
      .get<{ items: Question[] }>(`${API_BASE}/questions`)
      .subscribe({
        next: (res) => {
          if (res?.items?.length) {
            const existingIds = new Set(res.items.map((q) => q.id));
            const customLocal = this.state().questions.filter(
              (q) => !existingIds.has(q.id),
            );
            this.state.set({
              ...this.state(),
              questions: [...res.items, ...customLocal],
            });
          }
        },
        error: () => {
          // Offline fallback already loaded
        },
      });
  }

  setCurrentUser(user: UserProfile): void {
    this.persist({ ...this.state(), currentUser: user });
  }

  addQuestion(question: Question): void {
    this.persist({
      ...this.state(),
      questions: [question, ...this.state().questions],
    });
    void this.fb.saveQuestionToFirestore(question);
  }

  deleteQuestion(questionId: string): void {
    this.persist({
      ...this.state(),
      questions: this.state().questions.filter((q) => q.id !== questionId),
    });
    void this.fb.deleteQuestionFromFirestore(questionId);
  }

  rateFlashcard(questionId: string, rating: 'Hard' | 'Medium' | 'Easy'): void {
    const prev = this.state().flashcardProgress[questionId];
    const easyStreak = rating === 'Easy' ? (prev?.easyStreak || 0) + 1 : 0;
    const status: FlashcardProgress['status'] =
      easyStreak >= 2 ? 'Mastered' : 'Studying';

    const record: FlashcardProgress = {
      questionId,
      status,
      easyStreak,
      lastRating: rating,
      updatedAt: new Date().toISOString(),
    };

    this.persist({
      ...this.state(),
      flashcardProgress: {
        ...this.state().flashcardProgress,
        [questionId]: record,
      },
    });
    void this.fb.saveFlashcardProgress(record);
    this.syncReadinessToCloud();
  }

  saveQuizAttempt(attempt: QuizAttempt): void {
    this.persist({
      ...this.state(),
      quizAttempts: [attempt, ...this.state().quizAttempts],
    });
    void this.fb.saveQuizAttempt({
      id: attempt.id,
      score: attempt.percentage,
      totalQuestions: Math.max(1, Math.round(attempt.maxScore)),
      correctCount: Math.max(0, Math.round(attempt.totalScore)),
      topic: attempt.topic,
      createdAtIso: attempt.createdAt,
    });
    this.syncReadinessToCloud();
  }

  savePressureSession(session: PressureSession): void {
    this.persist({
      ...this.state(),
      pressureSessions: [session, ...this.state().pressureSessions],
    });
    const avg = (session.accuracy + session.depth + session.clarity) / 3;
    void this.fb.savePressureSession({
      id: session.id,
      questionId: session.questionId,
      questionTitle: session.questionTitle,
      topic: session.topic,
      round: session.round,
      transcript: session.answer,
      accuracy: session.accuracy,
      depth: session.depth,
      clarity: session.clarity,
      overallPercent: session.overallPercent,
      overallScore: Number(avg.toFixed(2)),
      matchedKeywords: session.matchedKeywords,
      missedKeywords: session.missedKeywords,
      feedback: session.feedback,
      followUpQuestion: session.followUpQuestion,
      createdAtIso: session.createdAt,
    });
    this.syncReadinessToCloud();
  }

  private syncReadinessToCloud(): void {
    const score = this.readinessScore();
    void this.fb.updatePresence(score);
    const fbUser = this.fb.firebaseUser();
    if (fbUser) {
      void this.fb.syncUserProfile(fbUser, undefined, score);
    }
  }

  resetDb(): void {
    if (this.activeUid && this.activeUid !== 'guest') {
      localStorage.removeItem(this.storageKey(this.activeUid));
    }
    this.state.set({
      ...this.createEmptyState(this.state().currentUser),
      questions: this.state().questions,
    });
  }
}
