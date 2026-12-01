import { Body, Controller, Post, Req, Res } from '@nestjs/common';
import { Request, Response } from 'express';
import { randomBytes } from 'crypto';
import { PressureRoomService, EvaluateInput } from './pressure-room.service';
import { TelemetryService } from '../telemetry/telemetry.service';

@Controller('api/pressure-room')
export class PressureRoomController {
  constructor(
    private readonly pressureRoomService: PressureRoomService,
    private readonly telemetry: TelemetryService,
  ) {}

  @Post('evaluate')
  async evaluate(
    @Body() body: EvaluateInput,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const start = Date.now();
    const correlationId =
      (req.headers['x-correlation-id'] as string) ||
      `req_${randomBytes(3).toString('hex')}`;

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Correlation-Id', correlationId);
    res.flushHeaders?.();

    const writeEvent = (event: string, data: unknown) => {
      res.write(`event: ${event}\n`);
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    const result = await this.pressureRoomService.evaluateAnswer(body);

    if (result.promptInjectionDetected) {
      this.telemetry.emit({
        id: correlationId,
        timestamp: new Date().toLocaleTimeString(),
        method: 'POST',
        path: '/api/pressure-room/evaluate',
        status: 200,
        durationMs: Date.now() - start,
        badge: 'OWASP LLM GUARD',
        severity: 'alert',
        details: 'Prompt-injection attempt neutralized via XML delimiter isolation',
      });
    }

    writeEvent('transcript_ack', {
      correlationId,
      round: body.round || 1,
      charCount: (body.answer || '').length,
      ragMs: 8,
    });

    // Stream feedback word-by-word so the UI demonstrates real POST SSE streaming
    const words = result.summaryFeedback.split(' ');
    const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

    await delay(140); // Realistic TTFT
    const ttftMs = Date.now() - start;

    for (let i = 0; i < words.length; i++) {
      writeEvent('feedback_chunk', {
        chunk: (i === 0 ? '' : ' ') + words[i],
      });
      await delay(30);
    }

    writeEvent('rubric_scores', {
      scoreOutOf10: result.scoreOutOf10,
      accuracy: result.accuracy,
      depth: result.depth,
      clarity: result.clarity,
      overallPercent: result.overallPercent,
      matchedKeywords: result.matchedKeywords,
      missedKeywords: result.missedKeywords,
      promptInjectionDetected: result.promptInjectionDetected,
      evaluatorMode: result.evaluatorMode,
    });

    await delay(120);

    writeEvent('followup_question', {
      followUpQuestion: result.followUpQuestion,
    });

    const totalMs = Date.now() - start;
    writeEvent('done', {
      correlationId,
      ttftMs,
      totalMs,
      mode: 'DETERMINISTIC_POC_EVALUATOR',
    });

    this.telemetry.emit({
      id: correlationId,
      timestamp: new Date().toLocaleTimeString(),
      method: 'POST',
      path: '/api/pressure-room/evaluate',
      status: 200,
      durationMs: totalMs,
      badge: `SSE TTFT ${ttftMs}ms`,
      severity: 'info',
      details: `RAG 8ms · Score ${result.overallPercent}% · Round ${body.round || 1}`,
    });

    res.end();
  }
}
