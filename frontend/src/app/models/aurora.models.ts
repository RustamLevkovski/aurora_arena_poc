export type QuestionType = 'OPEN_ENDED' | 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE';
export type Difficulty = 'Easy' | 'Medium' | 'Hard';
export type UserRole = 'CANDIDATE' | 'MENTOR' | 'ADMIN';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  accessToken?: string;
}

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

export interface FlashcardProgress {
  questionId: string;
  status: 'New' | 'Studying' | 'Mastered';
  easyStreak: number;
  lastRating?: 'Hard' | 'Medium' | 'Easy';
  updatedAt: string;
}

export interface QuizAttempt {
  id: string;
  topic: string;
  percentage: number;
  totalScore: number;
  maxScore: number;
  createdAt: string;
}

export interface PressureSession {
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
}

export interface TelemetryEvent {
  id: string;
  timestamp: string;
  method: string;
  path: string;
  status: number;
  durationMs: number;
  badge: string;
  severity: 'info' | 'success' | 'warning' | 'alert';
  details?: string;
}

export interface LocalDbState {
  currentUser: UserProfile;
  questions: Question[];
  flashcardProgress: Record<string, FlashcardProgress>;
  quizAttempts: QuizAttempt[];
  pressureSessions: PressureSession[];
}
