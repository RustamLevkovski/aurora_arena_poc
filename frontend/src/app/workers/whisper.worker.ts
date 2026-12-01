/// <reference lib="webworker" />

import { env, pipeline } from '@huggingface/transformers';

// Run purely in the browser (Hugging Face CDN + browser Cache API, no local filesystem)
env.allowLocalModels = false;
env.useBrowserCache = true;

const MODEL_ID = 'onnx-community/whisper-tiny.en';
let transcriberPromise: Promise<any> | null = null;

function getTranscriber(): Promise<any> {
  if (!transcriberPromise) {
    transcriberPromise = pipeline('automatic-speech-recognition', MODEL_ID, {
      dtype: 'q8',
      device: 'wasm',
      progress_callback: (info: any) => {
        postMessage({
          type: 'progress',
          status: info?.status || 'loading',
          file: info?.file || '',
          progress: typeof info?.progress === 'number' ? Math.round(info.progress) : undefined,
        });
      },
    });
  }
  return transcriberPromise;
}

addEventListener('message', async ({ data }) => {
  if (!data || typeof data !== 'object') return;

  if (data.type === 'preload') {
    try {
      await getTranscriber();
      postMessage({ type: 'ready' });
    } catch (err: any) {
      transcriberPromise = null;
      postMessage({ type: 'error', message: err?.message || 'Failed to load Whisper model.' });
    }
    return;
  }

  if (data.type === 'transcribe') {
    const start = performance.now();
    try {
      const transcriber = await getTranscriber();
      postMessage({ type: 'ready' });

      const audio: Float32Array = data.audio;
      const result = await transcriber(audio, {
        chunk_length_s: 30,
        stride_length_s: 5,
        return_timestamps: false,
      });

      const text = typeof result?.text === 'string' ? result.text.trim() : '';
      postMessage({
        type: 'result',
        requestId: data.requestId,
        text,
        durationMs: Math.round(performance.now() - start),
      });
    } catch (err: any) {
      postMessage({
        type: 'error',
        requestId: data.requestId,
        message: err?.message || 'Whisper transcription failed.',
      });
    }
  }
});
