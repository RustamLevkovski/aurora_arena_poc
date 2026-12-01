import { Injectable, NgZone, signal } from '@angular/core';
import { TelemetryEvent } from '../models/aurora.models';
import { FirebaseService } from './firebase.service';

@Injectable({ providedIn: 'root' })
export class XrayService {
  readonly isOpen = signal<boolean>(false);
  readonly events = signal<TelemetryEvent[]>([]);

  constructor(
    private readonly fb: FirebaseService,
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
    void this.fb.pushTelemetryEvent(full);
  }

  connect(): void {
    this.fb.subscribeTelemetry((items) => {
      this.zone.run(() => {
        if (items.length > 0) {
          this.events.set(items.slice(0, 30));
        }
      });
    });
  }

  flushCache(): void {
    this.emitLocal({
      method: 'POST',
      path: '/firebase/rtdb/flush-cache',
      status: 200,
      durationMs: 3,
      badge: 'RTDB SYNCED',
      severity: 'warning',
      details: 'Cache flush broadcast via Firebase Realtime Database',
    });
  }
}
