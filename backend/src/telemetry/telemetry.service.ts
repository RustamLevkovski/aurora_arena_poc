import { Injectable } from '@nestjs/common';
import { Subject, Observable } from 'rxjs';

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

@Injectable()
export class TelemetryService {
  private readonly stream$ = new Subject<TelemetryEvent>();
  private readonly recent: TelemetryEvent[] = [];
  private cacheWarm = true;

  emit(event: TelemetryEvent): void {
    this.recent.unshift(event);
    if (this.recent.length > 30) {
      this.recent.pop();
    }
    this.stream$.next(event);
  }

  getStream(): Observable<TelemetryEvent> {
    return this.stream$.asObservable();
  }

  getRecent(): TelemetryEvent[] {
    return this.recent;
  }

  isCacheWarm(): boolean {
    return this.cacheWarm;
  }

  setCacheWarm(warm: boolean): void {
    this.cacheWarm = warm;
  }
}
