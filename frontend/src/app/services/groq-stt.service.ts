import { Injectable, computed, signal } from '@angular/core';
import { XrayService } from './xray.service';

const GROQ_KEY_STORAGE = 'aurora_groq_api_key_v1';
const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/audio/transcriptions';
const GROQ_MODEL = 'whisper-large-v3-turbo';

// Technical domain prompt improves Whisper v3 Turbo accuracy on engineering terms
const TECH_INTERVIEW_PROMPT =
  'Angular, Signals, RxJS, switchMap, NgRx, NestJS, Guards, Interceptors, Pipes, TypeScript, JavaScript Event Loop, Microtask, Macrotask, Promise.all, Promise.allSettled, JWT, HttpOnly, SameSite=Strict, CSRF, Double-Submit Cookie, Redis, Cache-Aside, TTL, PostgreSQL, EXPLAIN ANALYZE, B-Tree, GIN, EventSource, ReadableStream, SSE, OWASP.';

@Injectable({ providedIn: 'root' })
export class GroqSttService {
  readonly apiKey = signal<string>(this.loadSavedKey());
  readonly hasApiKey = computed(() => this.apiKey().trim().length > 10);
  readonly isRecording = signal<boolean>(false);
  readonly recordingSeconds = signal<number>(0);
  readonly isTranscribing = signal<boolean>(false);
  readonly lastLatencyMs = signal<number | null>(null);
  readonly error = signal<string>('');

  private mediaRecorder: MediaRecorder | null = null;
  private mediaStream: MediaStream | null = null;
  private recordedChunks: Blob[] = [];
  private timerHandle: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly xray: XrayService) {}

  setApiKey(key: string): void {
    const trimmed = key.trim();
    this.apiKey.set(trimmed);
    this.error.set('');
    try {
      if (trimmed) {
        localStorage.setItem(GROQ_KEY_STORAGE, trimmed);
      } else {
        localStorage.removeItem(GROQ_KEY_STORAGE);
      }
    } catch {}
  }

  clearApiKey(): void {
    this.setApiKey('');
  }

  async startRecording(): Promise<void> {
    this.error.set('');

    if (!this.hasApiKey()) {
      this.error.set('Please enter your free Groq API key (gsk_...) first.');
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      this.error.set('Microphone access is not available in this browser.');
      return;
    }

    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.recordedChunks = [];

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : '';

      this.mediaRecorder = mimeType
        ? new MediaRecorder(this.mediaStream, { mimeType })
        : new MediaRecorder(this.mediaStream);

      this.mediaRecorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          this.recordedChunks.push(ev.data);
        }
      };

      this.mediaRecorder.start(250);
      this.isRecording.set(true);
      this.recordingSeconds.set(0);
      this.timerHandle = setInterval(() => {
        this.recordingSeconds.update((s) => s + 1);
      }, 1000);
    } catch (err: any) {
      this.error.set(err?.message || 'Microphone permission denied.');
      this.cleanup();
    }
  }

  async stopAndTranscribe(contextHint?: string): Promise<string> {
    if (!this.mediaRecorder || !this.isRecording()) {
      return '';
    }

    const blob = await new Promise<Blob>((resolve) => {
      const rec = this.mediaRecorder!;
      rec.onstop = () => {
        const mime = rec.mimeType || 'audio/webm';
        resolve(new Blob(this.recordedChunks, { type: mime }));
      };
      rec.stop();
      this.isRecording.set(false);
      this.cleanup();
    });

    if (blob.size < 400) {
      this.error.set('Recording was too short. Please speak for at least 1 second.');
      return '';
    }

    const key = this.apiKey().trim();
    if (!key) {
      this.error.set('Missing Groq API key.');
      return '';
    }

    this.isTranscribing.set(true);
    this.error.set('');
    const startedAt = performance.now();

    try {
      const ext = blob.type.includes('mp4') ? 'm4a' : 'webm';
      const formData = new FormData();
      formData.append('file', blob, `answer.${ext}`);
      formData.append('model', GROQ_MODEL);
      formData.append('language', 'en');
      formData.append('temperature', '0');
      formData.append('response_format', 'json');
      formData.append(
        'prompt',
        contextHint ? `${TECH_INTERVIEW_PROMPT} ${contextHint}`.slice(0, 800) : TECH_INTERVIEW_PROMPT,
      );

      const res = await fetch(GROQ_ENDPOINT, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${key}`,
        },
        body: formData,
      });

      const durationMs = Math.round(performance.now() - startedAt);
      this.lastLatencyMs.set(durationMs);

      if (!res.ok) {
        let errText = `Groq API error (${res.status})`;
        try {
          const errJson = await res.json();
          if (errJson?.error?.message) {
            errText = errJson.error.message;
          }
        } catch {}
        this.xray.emitLocal({
          method: 'POST',
          path: '/groq/v1/audio/transcriptions',
          status: res.status,
          durationMs,
          badge: `GROQ ERROR ${res.status}`,
          severity: 'alert',
          details: errText,
        });
        this.error.set(errText);
        return '';
      }

      const data = (await res.json()) as { text?: string };
      const text = (data.text || '').trim();

      this.xray.emitLocal({
        method: 'POST',
        path: '/groq/v1/audio/transcriptions',
        status: 200,
        durationMs,
        badge: `GROQ WHISPER ${durationMs}ms`,
        severity: 'success',
        details: `${GROQ_MODEL} transcribed ${text.length} chars`,
      });

      return text;
    } catch (err: any) {
      this.error.set(err?.message || 'Network error calling Groq Whisper API.');
      return '';
    } finally {
      this.isTranscribing.set(false);
    }
  }

  cancel(): void {
    if (this.mediaRecorder && this.isRecording()) {
      this.mediaRecorder.onstop = null;
      this.mediaRecorder.stop();
    }
    this.isRecording.set(false);
    this.cleanup();
  }

  private cleanup(): void {
    if (this.timerHandle) {
      clearInterval(this.timerHandle);
      this.timerHandle = null;
    }
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }
    this.mediaRecorder = null;
  }

  private loadSavedKey(): string {
    try {
      return localStorage.getItem(GROQ_KEY_STORAGE) || '';
    } catch {
      return '';
    }
  }
}
