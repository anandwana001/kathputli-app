'use client';

import { useEffect, useRef, useState } from 'react';
import type { TrackedHand } from '@/lib/hands/geometry';
import { loadHandLandmarker, nextTimestamp, resetHandLandmarker } from '@/lib/hands/landmarker';

export type TrackerStatus = 'off' | 'loading' | 'ready' | 'error';

// Inference rate cap. Rendering stays at display rate; puppets ease between samples.
const MIN_FRAME_MS = 1000 / 30;
// After this many failed frames in a row, rebuild the tracker instead of staying stuck.
const MAX_CONSECUTIVE_ERRORS = 5;

/**
 * Runs MediaPipe hand landmarks on the camera video, entirely in the browser.
 * `onFrame` is called for every processed frame with mirrored, normalised hands;
 * it is read through a ref so the loop never restarts when the callback changes.
 */
export function useHandTracking({
  video,
  enabled,
  onFrame,
}: {
  video: HTMLVideoElement | null;
  enabled: boolean;
  onFrame: (hands: TrackedHand[], t: number) => void;
}) {
  const [status, setStatus] = useState<TrackerStatus>('off');
  const [handCount, setHandCount] = useState(0);
  // Bumped to restart the loop with a freshly built tracker after repeated failures.
  const [retry, setRetry] = useState(0);
  const onFrameRef = useRef(onFrame);
  useEffect(() => {
    onFrameRef.current = onFrame;
  }, [onFrame]);

  useEffect(() => {
    if (!enabled || !video) {
      setStatus('off');
      setHandCount(0);
      onFrameRef.current([], performance.now());
      return;
    }

    let cancelled = false;
    let raf = 0;
    let lastVideoTime = -1;
    let lastRun = 0;
    let lastCount = -1;
    let errors = 0;
    setStatus('loading');

    loadHandLandmarker()
      .then((landmarker) => {
        if (cancelled) return;
        setStatus('ready');
        const loop = (now: number) => {
          if (cancelled) return;
          raf = requestAnimationFrame(loop);
          if (video.readyState < 2 || video.currentTime === lastVideoTime) return;
          if (now - lastRun < MIN_FRAME_MS) return;
          lastVideoTime = video.currentTime;
          lastRun = now;

          let hands: TrackedHand[] = [];
          try {
            const result = landmarker.detectForVideo(video, nextTimestamp());
            errors = 0;
            hands = result.landmarks.map((lm, i) => ({
              // Mirror x so landmarks line up with the selfie view the viewer sees.
              points: lm.map((p) => ({ x: 1 - p.x, y: p.y })),
              score: result.handedness[i]?.[0]?.score ?? 1,
            }));
          } catch (error) {
            errors++;
            if (errors === 1) console.error('[hands] detection failed:', error);
            if (errors >= MAX_CONSECUTIVE_ERRORS) {
              cancelled = true;
              cancelAnimationFrame(raf);
              resetHandLandmarker();
              setRetry((n) => n + 1);
              return;
            }
          }
          if (hands.length !== lastCount) {
            lastCount = hands.length;
            setHandCount(hands.length);
          }
          onFrameRef.current(hands, now);
        };
        raf = requestAnimationFrame(loop);
      })
      .catch((error) => {
        console.error('[hands] could not load the hand tracker:', error);
        if (!cancelled) setStatus('error');
      });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      onFrameRef.current([], performance.now());
    };
  }, [enabled, video, retry]);

  return { status, handCount };
}
