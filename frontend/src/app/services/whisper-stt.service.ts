import { Injectable, signal } from '@angular/core';
import { XrayService } from './xray.service';

@Injectable({ providedIn: 'root' })
export class WhisperSttService {
  readonly isRecording = signal<boolean>(false);
  readonly isLoadingModel = signal<boolean>(false);
  readonly modelReady = signal<boolean>(false);
  readonly modelProgress = signal<number>(0);
  readonly modelStatusText = signal<string>('');
  readonly isTranscribing = signal<boolean>(false);
  readonly error = signal<string>('');

  private worker: Worker | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private mediaStream: MediaStream | null = null;
  private recordedChunks: Blob[] = [];
  private pendingResolve: ((text: string) => void) | null = null;
  private pendingReject: ((err: Error) => void) | null = null;
  private requestCounter = 0;

  constructor(private readonly xray: XrayService) {}

  private ensureWorker(): Worker {
    if (!this.worker) {
      this.worker = new Worker(
        new URL('../workers/whisper.worker', import.meta.url),
        { type: 'module' },
      );
      this.worker.onmessage = ({ data }) => {
        if (!data) return;
        if (data.type === 'progress') {
          this.isLoadingModel.set(true);
          if (typeof data.progress === 'number') {
            this.modelProgress.set(data.progress);
          }
          if (data.file) {
            this.modelStatusText.set(`Downloading ${data.file} (${data.progress ?? 0}%)`);
          }
        } else if (data.type === 'ready') {
          this.isLoadingModel.set(false);
          this.modelReady.set(true);
          this.modelProgress.set(100);
          this.modelStatusText.set('Whisper Tiny AI ready (cached locally)');
        } else if (data.type === 'result') {
          this.isTranscribing.set(false);
          this.xray.emitLocal({
            method: 'POST',
            path: '/ai/whisper-tiny.en/transcribe',
            status: 200,
            durationMs: data.durationMs || 0,
            badge: 'AI WHISPER STT',
            severity: 'success',
            details: `Local WebAssembly Whisper transcribed ${data.text.length} chars in ${data.durationMs}ms`,
          });
          this.pendingResolve?.(data.text || '');
          this.pendingResolve = null;
          this.pendingReject = null;
        } else if (data.type === 'error') {
          this.isLoadingModel.set(false);
          this.isTranscribing.set(false);
          const msg = data.message || 'Whisper AI failed.';
          this.error.set(msg);
          this.pendingReject?.(new Error(msg));
          this.pendingResolve = null;
          this.pendingReject = null;
        }
      };
    }
    return this.worker;
  }

  preloadModel(): void {
    if (this.modelReady() || this.isLoadingModel()) return;
    this.error.set('');
    this.isLoadingModel.set(true);
    this.modelStatusText.set('Initializing Whisper AI (onnx-community/whisper-tiny.en)…');
    this.ensureWorker().postMessage({ type: 'preload' });
  }

  async startRecording(): Promise<void> {
    this.error.set('');
    if (!navigator.mediaDevices?.getUserMedia) {
      this.error.set('Microphone access is not available in this browser.');
      return;
    }

    // Start warming up the local Whisper model in the background while user speaks
    if (!this.modelReady() && !this.isLoadingModel()) {
      this.preloadModel();
    }

    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.recordedChunks = [];
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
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
    } catch (err: any) {
      this.error.set(err?.message || 'Microphone permission denied.');
      this.cleanupStream();
    }
  }

  async stopAndTranscribe(): Promise<string> {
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
      this.cleanupStream();
    });

    if (blob.size < 500) {
      return '';
    }

    this.isTranscribing.set(true);
    this.error.set('');

    try {
      const pcm16k = await this.decodeTo16kMono(blob);
      const worker = this.ensureWorker();
      const requestId = ++this.requestCounter;

      return await new Promise<string>((resolve, reject) => {
        this.pendingResolve = resolve;
        this.pendingReject = reject;
        worker.postMessage(
          { type: 'transcribe', requestId, audio: pcm16k },
          [pcm16k.buffer],
        );
      });
    } catch (err: any) {
      this.isTranscribing.set(false);
      this.error.set(err?.message || 'Failed to decode or transcribe audio.');
      return '';
    }
  }

  cancel(): void {
    if (this.mediaRecorder && this.isRecording()) {
      this.mediaRecorder.onstop = null;
      this.mediaRecorder.stop();
    }
    this.isRecording.set(false);
    this.cleanupStream();
  }

  private async decodeTo16kMono(blob: Blob): Promise<Float32Array> {
    const arrayBuffer = await blob.arrayBuffer();
    const audioCtx = new AudioContext({ sampleRate: 16000 });
    try {
      const decoded = await audioCtx.decodeAudioData(arrayBuffer.slice(0));
      // Mix down to mono Float32Array at 16 kHz
      if (decoded.numberOfChannels === 1) {
        return new Float32Array(decoded.getChannelData(0));
      }
      const ch0 = decoded.getChannelData(0);
      const ch1 = decoded.getChannelData(1);
      const mono = new Float32Array(decoded.length);
      const scale = Math.sqrt(2);
      for (let i = 0; i < decoded.length; i++) {
        mono[i] = (scale * (ch0[i] + ch1[i])) / 2;
      }
      return mono;
    } finally {
      await audioCtx.close();
    }
  }

  private cleanupStream(): void {
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }
    this.mediaRecorder = null;
  }
}
