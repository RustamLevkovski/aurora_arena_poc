import { Body, Controller, Get, Post, Sse, MessageEvent } from '@nestjs/common';
import { Observable, map, merge, interval, of } from 'rxjs';
import { SEED_QUESTIONS, UserRole } from '../data/seed-questions';
import { TelemetryService } from '../telemetry/telemetry.service';

@Controller('api')
export class ApiController {
  constructor(private readonly telemetry: TelemetryService) {}

  @Get('health')
  health() {
    return {
      status: 'ok',
      mode: 'POC_LOCAL_STORAGE_NO_AWS_NO_AI',
      timestamp: new Date().toISOString(),
    };
  }

  @Post('auth/login')
  login(@Body() body: { email: string; name?: string; role?: UserRole }) {
    const email = (body.email || 'ana.kovalenko@epam.com').trim();
    const role: UserRole =
      body.role ||
      (email.includes('admin')
        ? 'ADMIN'
        : email.includes('mentor')
          ? 'MENTOR'
          : 'CANDIDATE');

    return {
      accessToken: `poc_jwt_${Buffer.from(`${email}:${role}`).toString('base64')}`,
      user: {
        id: `usr_${email.split('@')[0]}`,
        email,
        name: body.name || email.split('@')[0].replace(/\./g, ' '),
        role,
      },
    };
  }

  @Get('questions')
  getQuestions() {
    const cacheStatus = this.telemetry.isCacheWarm() ? 'HIT' : 'MISS';
    this.telemetry.setCacheWarm(true);
    return {
      cacheStatus,
      items: SEED_QUESTIONS,
    };
  }

  @Post('practice/quiz/grade')
  gradeQuiz(
    @Body()
    body: {
      answers: Array<{ questionId: string; selectedOptionIds: string[] }>;
    },
  ) {
    const items = (body.answers || []).map((ans) => {
      const q = SEED_QUESTIONS.find((item) => item.id === ans.questionId);
      const correct = [...(q?.correctOptionIds || [])].sort();
      const selected = [...(ans.selectedOptionIds || [])].sort();

      let score = 0;
      if (q?.type === 'SINGLE_CHOICE') {
        score =
          selected.length === 1 && selected[0] === correct[0] ? 1 : 0;
      } else if (q?.type === 'MULTIPLE_CHOICE' && correct.length > 0) {
        const exact =
          selected.length === correct.length &&
          selected.every((v, idx) => v === correct[idx]);
        if (exact) {
          score = 1;
        } else {
          // Proportional partial credit without penalty below 0
          const hits = selected.filter((s) => correct.includes(s)).length;
          const wrong = selected.filter((s) => !correct.includes(s)).length;
          score = Math.max(0, Number(((hits - wrong) / correct.length).toFixed(2)));
        }
      }

      return {
        questionId: ans.questionId,
        type: q?.type || 'SINGLE_CHOICE',
        title: q?.title || '',
        selectedOptionIds: selected,
        correctOptionIds: correct,
        score,
        isExact: score === 1,
        explanation: q?.explanation || '',
        rubricKeywords: q?.rubricKeywords || [],
      };
    });

    const totalScore = items.reduce((acc, i) => acc + i.score, 0);
    const percentage =
      items.length > 0 ? Math.round((totalScore / items.length) * 100) : 0;

    return {
      percentage,
      totalScore: Number(totalScore.toFixed(2)),
      maxScore: items.length,
      results: items,
    };
  }

  @Post('xray/flush-cache')
  flushCache() {
    this.telemetry.setCacheWarm(false);
    this.telemetry.emit({
      id: `req_flush`,
      timestamp: new Date().toLocaleTimeString(),
      method: 'POST',
      path: '/api/xray/flush-cache',
      status: 200,
      durationMs: 2,
      badge: 'CACHE FLUSHED',
      severity: 'warning',
      details: 'Next GET /api/questions will report LOCAL DB MISS',
    });
    return { flushed: true };
  }

  @Get('xray/recent')
  getRecentTelemetry() {
    return this.telemetry.getRecent();
  }

  @Sse('xray/stream')
  xrayStream(): Observable<MessageEvent> {
    const live$ = this.telemetry
      .getStream()
      .pipe(map((data) => ({ type: 'telemetry', data }) as MessageEvent));
    const heartbeat$ = interval(15000).pipe(
      map(() => ({ type: 'heartbeat', data: { ts: Date.now() } }) as MessageEvent),
    );
    const initial$ = of({
      type: 'connected',
      data: { message: 'X-Ray telemetry stream connected' },
    } as MessageEvent);

    return merge(initial$, live$, heartbeat$);
  }
}
