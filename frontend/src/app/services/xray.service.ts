import { Injectable, NgZone, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { TelemetryEvent } from '../models/aurora.models';
import { API_BASE } from './local-db.service';

@Injectable({ providedIn: 'root' })
export class XrayService {
  readonly isOpen = signal<boolean>(false);
  readonly events = signal<TelemetryEvent[]>([]);
  private es: EventSource | null = null;

  constructor(
    private readonly http: HttpClient,
    private readonly zone: NgZone,
  ) {
    this.connect();
  }

  toggle(): void {
    this.isOpen.update((v) => !v);
  }

  emitLocal(event: Omit<TelemetryEvent, 'id' | 'timestamp'>): void {
    const id = 'req_' + Math.random().toString(16).slice(2, 8);
    const full: TelemetryEvent = {
      ...event,
      id,
      timestamp: new Date().toLocaleTimeString(),
    };
    this.events.update((list) => [full, ...list].slice(0, 30));
  }

  connect(): void {
    this.http.get<TelemetryEvent[]>(`${API_BASE}/xray/recent`).subscribe({
      next: (items) => this.events.set(items || []),
      error: () => {},
    });

    if (this.es || typeof EventSource === 'undefined') return;
    try {
      this.es = new EventSource(`${API_BASE}/xray/stream`);
      this.es.addEventListener('telemetry', (evt: MessageEvent) => {
        const parsed = JSON.parse(evt.data) as TelemetryEvent;
        this.zone.run(() => {
          this.events.update((list) => [parsed, ...list].slice(0, 30));
        });
      });
      this.es.onerror = () => {
        this.es?.close();
        this.es = null;
      };
    } catch {
      // Static GitHub Pages mode
    }
  }

  flushCache(): void {
    this.http.post(`${API_BASE}/xray/flush-cache`, {}).subscribe({
      next: () => {
        this.http.get(`${API_BASE}/questions`).subscribe();
      },
      error: () => {
        this.emitLocal({
          method: 'POST',
          path: '/api/xray/flush-cache',
          status: 200,
          durationMs: 2,
          badge: 'CACHE FLUSHED',
          severity: 'warning',
          details: 'Static PoC mode — next read reloads from localStorage DB',
        });
      },
    });
  }
}
