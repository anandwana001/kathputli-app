'use client';

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { GestureEvent } from '@/lib/hands/gestures';
import type { ShowBus } from '@/lib/show/bus';
import {
  GRADUATION_NOTE,
  LESSON_PREFIX,
  LESSON_STEPS,
  SKIP_NOTE,
  hintNote,
  stepNote,
  type StepDetector,
  type StepState,
} from '@/lib/show/lesson';

// 'free': lesson finished (or skipped). Hands play the puppets, or the troupe performs.
export type LessonMode = 'lesson' | 'free';

// The Guru gives one extra tip if a step takes longer than this.
const HINT_AFTER_MS = 20000;
// Card updates are throttled; the detector itself runs every frame.
const VIEW_UPDATE_MS = 100;
// A beat between finishing a step and starting the next, so the tick is visible.
const ADVANCE_DELAY_MS = 700;
// Each step stays up at least this long so the Guru can finish explaining it,
// even if the student gets it right away.
const MIN_STEP_MS = 4000;

const EMPTY: StepState = { done: false, progress: 0 };

/**
 * Runs the kathputli lesson: checks the current step against the live hand data,
 * advances when the student gets it, and has the Guru teach each step aloud
 * (`coach` sends a [LESSON] note to the agent, which words it in its own voice).
 * After the last step the show switches to free play with performances.
 */
export function useLesson({
  bus,
  active,
  coach,
}: {
  bus: RefObject<ShowBus>;
  /** Hands are being tracked and the Guru is in the channel. */
  active: boolean;
  coach?: (note: string) => void;
}) {
  const [mode, setMode] = useState<LessonMode>('lesson');
  const [stepIndex, setStepIndex] = useState(0);
  const [view, setView] = useState<StepState>(EMPTY);
  const detector = useRef<StepDetector>(LESSON_STEPS[0].detector());
  const advancing = useRef(false);
  const coachRef = useRef(coach);
  useEffect(() => {
    coachRef.current = coach;
  }, [coach]);

  const goTo = useCallback((index: number) => {
    advancing.current = false;
    detector.current = LESSON_STEPS[index].detector();
    setView(EMPTY);
    setStepIndex(index);
  }, []);

  // Check the current step every frame while the lesson is running.
  useEffect(() => {
    if (!active || mode !== 'lesson') return;
    let raf = 0;
    let lastView = 0;
    const stepStart = performance.now();
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (advancing.current) return;
      const result = detector.current.update(bus.current.controls, now);
      if (now - lastView > VIEW_UPDATE_MS || result.done) {
        lastView = now;
        setView(result);
      }
      if (!result.done) return;
      advancing.current = true;
      timeout = setTimeout(() => {
        const next = stepIndex + 1;
        if (next >= LESSON_STEPS.length) {
          setMode('free');
          coachRef.current?.(GRADUATION_NOTE);
        } else {
          goTo(next);
          coachRef.current?.(stepNote(next, true));
        }
      }, Math.max(ADVANCE_DELAY_MS, MIN_STEP_MS - (now - stepStart)));
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      if (timeout) clearTimeout(timeout);
      advancing.current = false;
    };
  }, [active, mode, stepIndex, bus, goTo]);

  // One gentle hint per step if the student is stuck.
  useEffect(() => {
    if (!active || mode !== 'lesson') return;
    const id = setTimeout(() => coachRef.current?.(hintNote(stepIndex)), HINT_AFTER_MS);
    return () => clearTimeout(id);
  }, [active, mode, stepIndex]);

  const onGesture = useCallback((event: GestureEvent) => {
    detector.current.onGesture?.(event);
  }, []);

  const skip = useCallback(() => {
    setMode('free');
    coachRef.current?.(SKIP_NOTE);
  }, []);

  const practiseAgain = useCallback(() => {
    goTo(0);
    setMode('lesson');
    coachRef.current?.(
      `${LESSON_PREFIX} The student wants to practise the strings again from the start. Say "Let us practise!" in your own words and ask them to raise both hands to the camera.`,
    );
  }, [goTo]);

  return {
    mode,
    stepIndex,
    step: LESSON_STEPS[stepIndex],
    view,
    onGesture,
    skip,
    practiseAgain,
  };
}
