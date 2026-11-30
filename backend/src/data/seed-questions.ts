export type QuestionType = 'OPEN_ENDED' | 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE';
export type Difficulty = 'Easy' | 'Medium' | 'Hard';
export type UserRole = 'CANDIDATE' | 'MENTOR' | 'ADMIN';

export interface QuizOption {
  id: string;
  text: string;
}

export interface Question {
  id: string;
  topic: string;
  difficulty: Difficulty;
  type: QuestionType;
  title: string;
  referenceAnswer?: string;
  rubricKeywords: string[];
  options?: QuizOption[];
  correctOptionIds?: string[];
  explanation?: string;
  followUpTemplates?: Record<string, string>;
  status: 'DRAFT' | 'PUBLISHED';
}

export const SEED_QUESTIONS: Question[] = [
  // OPEN_ENDED (Pressure Room & Flashcards)
  {
    id: 'q-sec-1',
    topic: 'Security',
    difficulty: 'Hard',
    type: 'OPEN_ENDED',
    title: 'Walk me through how you would secure JWT authentication and handle stolen refresh tokens in NestJS.',
    referenceAnswer:
      'Store short-lived JWT access tokens strictly in memory (NgRx) and rotating refresh tokens in HttpOnly, Secure, SameSite=Strict cookies. Hash refresh tokens in the database, rotate on every refresh, and maintain a Redis revocation list so stolen tokens or role changes invalidate sessions immediately.',
    rubricKeywords: [
      'in memory',
      'httponly',
      'samesite',
      'rotation',
      'redis',
      'revocation',
      'short-lived',
    ],
    followUpTemplates: {
      rotation:
        'If an attacker steals a valid refresh token and uses it before the legitimate user, how does refresh token rotation detect reuse and revoke the token family?',
      redis:
        'Why is an in-memory store like Redis preferred over querying PostgreSQL on every request when checking revoked sessions or rate limits?',
      httponly:
        'Why is storing a refresh token in an HttpOnly cookie safer than localStorage, and what new attack vector (CSRF) does it introduce?',
      default:
        'How would you protect the /auth/refresh endpoint against CSRF if the refresh token is stored in an HttpOnly cookie?',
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
      'Requests flow through Middleware first, then Guards (Auth/RBAC), then Interceptors (before handler), then Pipes (DTO validation/transformation), then the Route Handler, then Interceptors (after handler for telemetry/logging), and finally Exception Filters on errors.',
    rubricKeywords: [
      'middleware',
      'guards',
      'interceptors',
      'pipes',
      'validation',
      'exception filter',
    ],
    followUpTemplates: {
      pipes:
        'What happens if you attach a ValidationPipe with whitelist and forbidNonWhitelisted enabled, and an unknown field arrives in the DTO?',
      interceptors:
        'How can a single NestJS Interceptor measure total request duration and emit structured telemetry without duplicating code across controllers?',
      default:
        'When should you put authentication logic in a NestJS Guard rather than Express Middleware?',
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
      'JavaScript runs on a single call stack. Synchronous code executes first, then the microtask queue (Promise callbacks, queueMicrotask) drains completely before the next macrotask (setTimeout, I/O). Promise.all() short-circuits on the first rejection, while Promise.allSettled() waits for all promises and returns fulfilled/rejected status objects.',
    rubricKeywords: [
      'call stack',
      'microtask',
      'macrotask',
      'short-circuit',
      'promise.all',
      'allsettled',
    ],
    followUpTemplates: {
      microtask:
        'Can a recursive microtask loop starve the browser rendering pipeline or setTimeout callbacks? Why?',
      allsettled:
        'In a dashboard calling 3 independent APIs, when would you choose Promise.allSettled() over Promise.all()?',
      default:
        'What is the execution order of console.log, setTimeout(0), and Promise.resolve().then()?',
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
      'Angular Signals provide synchronous, fine-grained reactive state with automatic dependency tracking and glitch-free computed values—ideal for UI state and OnPush change detection. RxJS excels at asynchronous event streams, HTTP cancellation (switchMap), debouncing, and real-time SSE/WebSocket streams.',
    rubricKeywords: [
      'synchronous',
      'fine-grained',
      'computed',
      'asynchronous',
      'debounce',
      'switchmap',
    ],
    followUpTemplates: {
      computed:
        'How do computed() signals avoid unnecessary recalculations compared to template method calls?',
      switchmap:
        'Why is RxJS switchMap still preferred over Signals for typeahead search API calls?',
      default:
        'How do toSignal() and toObservable() bridge Angular Signals and RxJS in a standalone component?',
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
      'In Cache-Aside, the application checks Redis first (sub-5ms hit). On a miss, it queries PostgreSQL, writes the result to Redis with a TTL, and returns it. On write mutations, deterministically delete affected cache keys. For PostgreSQL, use EXPLAIN ANALYZE to add composite B-Tree indexes for equality/range queries and GIN indexes for JSONB.',
    rubricKeywords: [
      'cache-aside',
      'ttl',
      'invalidation',
      'explain analyze',
      'b-tree',
      'gin',
    ],
    followUpTemplates: {
      invalidation:
        'What is a cache stampede (thundering herd), and how can you prevent it when a hot cache key expires?',
      'explain analyze':
        'When reading an EXPLAIN ANALYZE plan, what tells you PostgreSQL is doing a Seq Scan instead of an Index Scan?',
      default:
        'When would you choose a GIN index over a composite B-Tree index in PostgreSQL?',
    },
    status: 'PUBLISHED',
  },

  // SINGLE_CHOICE & MULTIPLE_CHOICE (Timed Quiz & Live Blitz)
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
    explanation:
      'Cross-origin attackers cannot read cookies from your domain, so requiring a matching X-CSRF-Token header alongside the CSRF cookie proves the request originated from your Angular SPA.',
    rubricKeywords: ['X-CSRF-Token header', 'CSRF cookie', 'cross-origin'],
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
    explanation:
      'Refresh tokens must use HttpOnly + SameSite=Strict cookies, hashed DB rotation, and Redis revocation—never URL query parameters (which leak into access logs).',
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
    explanation:
      'Native EventSource is limited to GET without custom headers; using fetch() + ReadableStream lets Angular send POST bodies and Authorization: Bearer headers cleanly.',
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
    explanation:
      'B-Tree handles equality/range queries, GIN excels at JSONB/text search, and transactions guarantee atomicity—whereas excess indexes slow down INSERT/UPDATE writes.',
    rubricKeywords: ['B-Tree', 'GIN', 'atomicity'],
    status: 'PUBLISHED',
  },
];
