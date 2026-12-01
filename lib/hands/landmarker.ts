import type { HandLandmarker } from '@mediapipe/tasks-vision';

// The WASM runtime must match the installed @mediapipe/tasks-vision version.
// Both can be self-hosted (e.g. from /public) for offline booths via these env vars.
const WASM_BASE =
  process.env.NEXT_PUBLIC_MEDIAPIPE_WASM_URL ??
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.2/wasm';
const MODEL_URL =
  process.env.NEXT_PUBLIC_HAND_MODEL_URL ??
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task';

let shared: Promise<HandLandmarker> | null = null;

// MediaPipe's VIDEO mode rejects any frame whose timestamp is not strictly greater
// than the previous one, and a rejected frame breaks the graph for later frames too.
// Every call (warm-up included) takes its timestamp from this one clock.
let lastTimestamp = 0;
export function nextTimestamp(): number {
  lastTimestamp = Math.max(performance.now(), lastTimestamp + 1);
  return lastTimestamp;
}

/** Drops the cached landmarker so the next load builds a fresh graph. */
export function resetHandLandmarker() {
  shared?.then((l) => l.close()).catch(() => {});
  shared = null;
}

/**
 * Lazily creates one HandLandmarker per page (the model is ~7.5 MB and the WASM
 * runtime is heavy, so it is loaded only when the show starts). Tries the GPU
 * delegate first and falls back to CPU on machines without WebGL2.
 */
export function loadHandLandmarker(): Promise<HandLandmarker> {
  if (!shared) {
    shared = (async () => {
      const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
      const fileset = await FilesetResolver.forVisionTasks(WASM_BASE);
      const create = (delegate: 'GPU' | 'CPU') =>
        HandLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: MODEL_URL, delegate },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.6,
          minHandPresenceConfidence: 0.6,
          minTrackingConfidence: 0.5,
        });
      let landmarker: HandLandmarker;
      try {
        landmarker = await create('GPU');
      } catch (error) {
        console.warn('[hands] GPU delegate unavailable, using CPU:', error);
        landmarker = await create('CPU');
      }
      // The first inference compiles GPU shaders (~3 s). Pay that cost while the UI
      // still says "loading" rather than freezing the first frames of the show.
      const warmup = document.createElement('canvas');
      warmup.width = warmup.height = 64;
      warmup.getContext('2d')?.fillRect(0, 0, 64, 64);
      landmarker.detectForVideo(warmup, nextTimestamp());
      return landmarker;
    })();
    // Allow a retry after a failed load (e.g. offline at first try).
    shared.catch(() => {
      shared = null;
    });
  }
  return shared;
}
