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
    id: 'q-sec-1',
    topic: 'Security',
    difficulty: 'Hard',
    type: 'OPEN_ENDED',
    title: 'Walk me through how you would secure JWT authentication and handle stolen refresh tokens in NestJS.',
    referenceAnswer:
      'Store short-lived JWT access tokens strictly in memory (NgRx) and rotating refresh tokens in HttpOnly, Secure, SameSite=Strict cookies. Hash refresh tokens in the database, rotate on every refresh, and maintain a Redis revocation list so stolen tokens or role changes invalidate sessions immediately.',
    rubricKeywords: ['in memory', 'httponly', 'samesite', 'rotation', 'redis', 'revocation', 'short-lived'],
    followUpTemplates: {
      rotation: 'If an attacker steals a valid refresh token and uses it before the legitimate user, how does refresh token rotation detect reuse and revoke the token family?',
      redis: 'Why is an in-memory store like Redis preferred over querying PostgreSQL on every request when checking revoked sessions or rate limits?',
      httponly: 'Why is storing a refresh token in an HttpOnly cookie safer than localStorage, and what new attack vector (CSRF) does it introduce?',
      default: 'How would you protect the /auth/refresh endpoint against CSRF if the refresh token is stored in an HttpOnly cookie?',
    },
    status: 'PUBLISHED',
  },
  {
    id: 'q-be-1',
    topic: 'Backend',
    difficulty: 'Medium',
    type: 'OPEN_ENDED',
    title: 'How does NestJS request lifecycle work from incoming HTTP request to response, including Guards and Interceptors?',
    referenceAnswer:
      'Middleware -> Guards -> Interceptors (before) -> Pipes (validation) -> Route Handler -> Interceptors (after) -> Exception Filters.',
    rubricKeywords: ['middleware', 'guards', 'interceptors', 'pipes', 'validation', 'exception filter'],
    followUpTemplates: {
      pipes: 'What happens if you attach a ValidationPipe with whitelist and forbidNonWhitelisted enabled, and an unknown field arrives in the DTO?',
      interceptors: 'How can a single NestJS Interceptor measure total request duration and emit structured telemetry without duplicating code across controllers?',
      default: 'When should you put authentication logic in a NestJS Guard rather than Express Middleware?',
    },
    status: 'PUBLISHED',
  },
  {
    id: 'q-js-1',
    topic: 'JS Core',
    difficulty: 'Medium',
    type: 'OPEN_ENDED',
    title: 'Explain the JavaScript Event Loop, Microtask Queue, and the difference between Promise.all() and Promise.allSettled().',
    referenceAnswer:
      'Synchronous code runs on the call stack, then microtasks (Promises) drain completely before the next macrotask (setTimeout, I/O). Promise.all() short-circuits on first rejection; Promise.allSettled() waits for all promises.',
    rubricKeywords: ['call stack', 'microtask', 'macrotask', 'short-circuit', 'promise.all', 'allsettled'],
    followUpTemplates: {
      microtask: 'Can a recursive microtask loop starve the browser rendering pipeline or setTimeout callbacks? Why?',
      allsettled: 'In a dashboard calling 3 independent APIs, when would you choose Promise.allSettled() over Promise.all()?',
      default: 'What is the execution order of console.log, setTimeout(0), and Promise.resolve().then()?',
    },
    status: 'PUBLISHED',
  },
  {
    id: 'q-fe-1',
    topic: 'Frontend',
    difficulty: 'Easy',
    type: 'OPEN_ENDED',
    title: 'Compare Angular Signals with RxJS Observables. When should you use each?',
    referenceAnswer:
      'Angular Signals provide synchronous, fine-grained reactive state with glitch-free computed values; RxJS excels at async streams, switchMap cancellation, debouncing, and SSE/WebSockets.',
    rubricKeywords: ['synchronous', 'fine-grained', 'computed', 'asynchronous', 'debounce', 'switchmap'],
    followUpTemplates: {
      computed: 'How do computed() signals avoid unnecessary recalculations compared to template method calls?',
      switchmap: 'Why is RxJS switchMap still preferred over Signals for typeahead search API calls?',
      default: 'How do toSignal() and toObservable() bridge Angular Signals and RxJS in a standalone component?',
    },
    status: 'PUBLISHED',
  },
  {
    id: 'q-db-1',
    topic: 'Databases',
    difficulty: 'Hard',
    type: 'OPEN_ENDED',
    title: 'Explain Cache-Aside with Redis and how you handle cache invalidation and PostgreSQL indexing.',
    referenceAnswer:
      'Check Redis first (sub-5ms hit), fallback to PostgreSQL on miss with TTL, and deterministically delete keys on writes. Use EXPLAIN ANALYZE to add B-Tree and GIN indexes.',
    rubricKeywords: ['cache-aside', 'ttl', 'invalidation', 'explain analyze', 'b-tree', 'gin'],
    followUpTemplates: {
      invalidation: 'What is a cache stampede (thundering herd), and how can you prevent it when a hot cache key expires?',
      default: 'When would you choose a GIN index over a composite B-Tree index in PostgreSQL?',
    },
    status: 'PUBLISHED',
  },
  {
    id: 'q-quiz-1',
    topic: 'Security',
    difficulty: 'Hard',
    type: 'SINGLE_CHOICE',
    title: 'How does the Double-Submit Cookie pattern prevent CSRF attacks?',
    options: [
      { id: 'A', text: 'Encrypts the JWT access token inside browser localStorage' },
      { id: 'B', text: 'Verifies that a readable CSRF cookie matches an explicit X-CSRF-Token request header' },
      { id: 'C', text: 'Blocks all cross-origin GET requests using strict CORS headers' },
      { id: 'D', text: 'Rotates the user bcrypt password hash on every API call' },
    ],
    correctOptionIds: ['B'],
    explanation: 'Cross-origin attackers cannot read cookies from your domain, so requiring a matching X-CSRF-Token header alongside the CSRF cookie proves the request originated from your Angular SPA.',
    rubricKeywords: ['X-CSRF-Token header', 'CSRF cookie'],
    status: 'PUBLISHED',
  },
  {
    id: 'q-quiz-2',
    topic: 'Security',
    difficulty: 'Medium',
    type: 'MULTIPLE_CHOICE',
    title: 'Which security controls should protect a JWT Refresh Token?',
    options: [
      { id: 'A', text: 'Store in an HttpOnly cookie so client JavaScript cannot read it' },
      { id: 'B', text: 'Enforce SameSite=Strict and Secure flags' },
      { id: 'C', text: 'Pass the token in URL query parameters for SSE endpoints' },
      { id: 'D', text: 'Hash in DB with single-use rotation & Redis revocation on role change' },
    ],
    correctOptionIds: ['A', 'B', 'D'],
    explanation: 'Refresh tokens must use HttpOnly + SameSite=Strict cookies, hashed DB rotation, and Redis revocation—never URL query parameters.',
    rubricKeywords: ['HttpOnly', 'SameSite=Strict', 'Redis revocation'],
    status: 'PUBLISHED',
  },
  {
    id: 'q-quiz-3',
    topic: 'Backend',
    difficulty: 'Medium',
    type: 'SINGLE_CHOICE',
    title: 'Why does native browser EventSource fail for POST /pressure-room/evaluate with a Bearer token?',
    options: [
      { id: 'A', text: 'EventSource only supports XML payloads' },
      { id: 'B', text: 'EventSource only supports GET requests and cannot send custom Authorization headers' },
      { id: 'C', text: 'NestJS cannot stream text/event-stream responses' },
      { id: 'D', text: 'Browsers block SSE over HTTPS' },
    ],
    correctOptionIds: ['B'],
    explanation: 'Native EventSource is limited to GET without custom headers; using fetch() + ReadableStream lets Angular send POST bodies and Authorization: Bearer headers cleanly.',
    rubricKeywords: ['EventSource', 'Authorization', 'ReadableStream'],
    status: 'PUBLISHED',
  },
  {
    id: 'q-quiz-4',
    topic: 'Databases',
    difficulty: 'Hard',
    type: 'MULTIPLE_CHOICE',
    title: 'Which statements are true about PostgreSQL indexing and transactions?',
    options: [
      { id: 'A', text: 'B-Tree indexes speed up equality (=) and range (<, >, BETWEEN) queries' },
      { id: 'B', text: 'GIN indexes are well-suited for JSONB containment and full-text search' },
      { id: 'C', text: 'Wrapping quiz submission in a transaction ensures atomic score + answer persistence' },
      { id: 'D', text: 'Adding an index on every column speeds up INSERT and UPDATE performance' },
    ],
    correctOptionIds: ['A', 'B', 'C'],
    explanation: 'B-Tree handles equality/range queries, GIN excels at JSONB/text search, and transactions guarantee atomicity—whereas excess indexes slow down INSERT/UPDATE writes.',
    rubricKeywords: ['B-Tree', 'GIN', 'atomicity'],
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

  // Composite Readiness = 20% Flashcards + 35% Quiz + 45% Pressure Room (starts at 0% for new users)
  readonly readinessScore = computed(() => {
    const fcValues = Object.values(this.flashcardProgress());
    const fcScore =
      fcValues.length > 0
        ? Math.round(
            fcValues.reduce(
              (acc, f) => acc + (f.status === 'Mastered' ? 100 : 55),
              0,
            ) / fcValues.length,
          )
        : 0;

    const quizzes = this.quizAttempts();
    const quizScore =
      quizzes.length > 0
        ? Math.round(
            quizzes.reduce((a, b) => a + b.percentage, 0) / quizzes.length,
          )
        : 0;

    const sessions = this.pressureSessions();
    const pressureScore =
      sessions.length > 0
        ? Math.round(
            sessions.reduce((a, b) => a + b.overallPercent, 0) / sessions.length,
          )
        : 0;

    return Math.round(fcScore * 0.2 + quizScore * 0.35 + pressureScore * 0.45);
  });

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
    void this.fb.updatePresence(this.readinessScore());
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
    void this.fb.updatePresence(this.readinessScore());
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
    void this.fb.updatePresence(this.readinessScore());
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
