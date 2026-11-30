import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { randomBytes } from 'crypto';
import { TelemetryService } from './telemetry.service';

@Injectable()
export class TelemetryInterceptor implements NestInterceptor {
  constructor(private readonly telemetry: TelemetryService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const req = http.getRequest();
    const res = http.getResponse();

    // Skip wrapping SSE streams directly
    if (req.url?.includes('/xray/stream') || req.url?.includes('/pressure-room/evaluate')) {
      return next.handle();
    }

    const correlationId =
      (req.headers['x-correlation-id'] as string) ||
      `req_${randomBytes(3).toString('hex')}`;
    res.setHeader('X-Correlation-Id', correlationId);
    const start = Date.now();

    return next.handle().pipe(
      tap({
        next: () => {
          const durationMs = Math.max(1, Date.now() - start);
          const isRead = req.method === 'GET';
          const badge = isRead
            ? this.telemetry.isCacheWarm()
              ? `CACHE HIT ${durationMs}ms`
              : `LOCAL DB ${durationMs + 18}ms`
            : `API ${durationMs}ms`;

          this.telemetry.emit({
            id: correlationId,
            timestamp: new Date().toLocaleTimeString(),
            method: req.method,
            path: req.url,
            status: res.statusCode || 200,
            durationMs,
            badge,
            severity: isRead && !this.telemetry.isCacheWarm() ? 'warning' : 'success',
          });
        },
        error: (err) => {
          const durationMs = Math.max(1, Date.now() - start);
          this.telemetry.emit({
            id: correlationId,
            timestamp: new Date().toLocaleTimeString(),
            method: req.method,
            path: req.url,
            status: err?.status || 500,
            durationMs,
            badge: `ERROR ${err?.status || 500}`,
            severity: 'alert',
            details: err?.message || 'Request failed',
          });
        },
      }),
    );
  }
}
