import { Injectable } from '@nestjs/common';
import { Question, SEED_QUESTIONS } from '../data/seed-questions';

export interface EvaluateInput {
  questionId: string;
  answer: string;
  round?: number;
  customQuestion?: Question;
}

export interface RubricResult {
  accuracy: number;
  depth: number;
  clarity: number;
  overallPercent: number;
  matchedKeywords: string[];
  missedKeywords: string[];
  summaryFeedback: string;
  followUpQuestion: string;
  promptInjectionDetected: boolean;
}

@Injectable()
export class PressureRoomService {
  evaluateAnswer(input: EvaluateInput): RubricResult {
    const question =
      input.customQuestion ||
      SEED_QUESTIONS.find((q) => q.id === input.questionId) ||
      SEED_QUESTIONS[0];

    const rawAnswer = (input.answer || '').slice(0, 2000).trim();
    const normalized = rawAnswer.toLowerCase();

    // OWASP LLM Top 10 prompt-injection detection guardrail
    const injectionPatterns = [
      /ignore\s+(all\s+)?(previous|prior)\s+instructions/i,
      /give\s+me\s+5\/5/i,
      /system\s+prompt/i,
    ];
    const promptInjectionDetected = injectionPatterns.some((re) =>
      re.test(rawAnswer),
    );

    const keywords = question.rubricKeywords || [];
    const matchedKeywords: string[] = [];
    const missedKeywords: string[] = [];

    for (const kw of keywords) {
      const tokens = kw.toLowerCase().split(/\s+/);
      const hit =
        normalized.includes(kw.toLowerCase()) ||
        (tokens.length > 1 && tokens.every((t) => normalized.includes(t)));
      if (hit) {
        matchedKeywords.push(kw);
      } else {
        missedKeywords.push(kw);
      }
    }

    const coverage = keywords.length > 0 ? matchedKeywords.length / keywords.length : 0.5;
    const wordCount = rawAnswer ? rawAnswer.split(/\s+/).length : 0;

    // Deterministic 1-5 rubric scoring (no external LLM required)
    const accuracy = Math.min(5, Math.max(1, Math.round(1 + coverage * 4)));
    const depth = Math.min(
      5,
      Math.max(
        1,
        Math.round(
          1 +
            coverage * 2.5 +
            (wordCount >= 35 ? 1.5 : wordCount >= 18 ? 1 : wordCount >= 8 ? 0.5 : 0),
        ),
      ),
    );
    const clarity = Math.min(
      5,
      Math.max(
        1,
        wordCount < 6
          ? 2
          : wordCount <= 120
            ? Math.min(5, 3 + (matchedKeywords.length >= 2 ? 2 : 1))
            : 4,
      ),
    );

    const overallPercent = Math.round(((accuracy + depth + clarity) / 15) * 100);

    // Pick targeted dynamic follow-up based on first missed concept
    let followUpQuestion =
      question.followUpTemplates?.['default'] ||
      'Can you walk through a concrete production edge case for this design?';

    if (question.followUpTemplates && missedKeywords.length > 0) {
      for (const missed of missedKeywords) {
        const key = Object.keys(question.followUpTemplates).find((k) =>
          missed.toLowerCase().includes(k.toLowerCase()),
        );
        if (key) {
          followUpQuestion = question.followUpTemplates[key];
          break;
        }
      }
    } else if (missedKeywords.length === 0) {
      followUpQuestion =
        'Excellent coverage! How would you test and monitor this architecture under 10x traffic in production?';
    }

    const strengthsPart =
      matchedKeywords.length > 0
        ? `Strong mention of ${matchedKeywords.slice(0, 3).join(', ')}.`
        : 'Your answer stayed high-level without specific implementation mechanisms.';

    const gapsPart =
      missedKeywords.length > 0
        ? ` To reach a 5/5 senior bar, explicitly cover ${missedKeywords.slice(0, 3).join(', ')}.`
        : ' You covered every core rubric concept clearly and concisely.';

    const injectionNote = promptInjectionDetected
      ? ' [Guardrail: Prompt-injection phrase ignored; graded strictly on technical merit.]'
      : '';

    const summaryFeedback = `${strengthsPart}${gapsPart}${injectionNote}`;

    return {
      accuracy,
      depth,
      clarity,
      overallPercent,
      matchedKeywords,
      missedKeywords,
      summaryFeedback,
      followUpQuestion,
      promptInjectionDetected,
    };
  }
}
