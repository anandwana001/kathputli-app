import type { Vec } from '@/lib/hands/geometry';
import type { PuppetControl, Slot } from '@/lib/hands/mapping';
import type { StringPart, StringPulls } from '@/lib/hands/strings';
import type { PerformanceId } from './performances';

export type PuppetActionKind = 'bow' | 'wave' | 'jump' | 'nod' | 'twirl';

/** A short choreographed move layered on top of whatever is driving the puppet. */
export type PuppetAction = {
  slot: 0 | 1;
  kind: PuppetActionKind;
  /** performance.now() when it started. */
  start: number;
};

export const ACTION_MS: Record<PuppetActionKind, number> = {
  bow: 1500,
  wave: 1800,
  jump: 900,
  nod: 1100,
  twirl: 1600,
};

/**
 * Per-frame data shared between the hand tracker and the puppet animator.
 * Lives in a ref so 30–60 fps updates never re-render React.
 */
export type ShowBus = {
  controls: [PuppetControl | null, PuppetControl | null];
  actions: PuppetAction[];
  /** Latest tracked hands for the self-view overlay, and when they were seen. */
  hands: {
    slot: Slot;
    points: Vec[];
    pulls: StringPulls;
    leftArmFinger: 'index' | 'pinky';
  }[];
  handsAt: number;
  /** Strings being taught right now (highlighted on the hand overlay). */
  focus: StringPart[];
  /** The automatic performance running now, if any (started at performance.now()). */
  performance: { id: PerformanceId; start: number } | null;
};

export function createShowBus(): ShowBus {
  return { controls: [null, null], actions: [], hands: [], handsAt: 0, focus: [], performance: null };
}
