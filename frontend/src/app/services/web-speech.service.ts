import { Injectable, NgZone, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class WebSpeechService {
  readonly isSupported = signal<boolean>(false);
  readonly isListening = signal<boolean>(false);
  readonly interimTranscript = signal<string>('');
  readonly error = signal<string | null>(null);

  private recognition: any = null;

  constructor(private readonly zone: NgZone) {
    const SpeechRec =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    if (SpeechRec) {
      this.isSupported.set(true);
      this.recognition = new SpeechRec();
      this.recognition.continuous = true;
      this.recognition.interimResults = true;
      this.recognition.lang = 'en-US';
    }
  }

  start(onFinalText: (text: string) => void): void {
    if (!this.recognition) {
      this.error.set('Web Speech API is not supported in this browser. Using Keyboard Mode.');
      return;
    }
    this.error.set(null);
    this.interimTranscript.set('');

    this.recognition.onstart = () => {
      this.zone.run(() => this.isListening.set(true));
    };

    this.recognition.onresult = (event: any) => {
      let interim = '';
      let finalChunk = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalChunk += transcript + ' ';
        } else {
          interim += transcript;
        }
      }
      this.zone.run(() => {
        this.interimTranscript.set(interim);
        if (finalChunk.trim()) {
          onFinalText(finalChunk.trim());
        }
      });
    };

    this.recognition.onerror = (event: any) => {
      this.zone.run(() => {
        this.isListening.set(false);
        this.error.set(
          event.error === 'not-allowed'
            ? 'Microphone permission denied. Switched to Keyboard Mode.'
            : `Speech recognition error (${event.error}). You can type your answer below.`,
        );
      });
    };

    this.recognition.onend = () => {
      this.zone.run(() => {
        this.isListening.set(false);
        this.interimTranscript.set('');
      });
    };

    try {
      this.recognition.start();
    } catch {
      // already started
    }
  }

  stop(): void {
    if (this.recognition && this.isListening()) {
      try {
        this.recognition.stop();
      } catch {
        // ignore
      }
    }
    this.isListening.set(false);
  }
}
