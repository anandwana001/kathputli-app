import {
  INDEX_MCP,
  THUMB_TIP,
  extendedFingerCount,
  handSize,
  isThumbOut,
  palmCenter,
  dist,
  type Vec,
} from './geometry';
import type { Slot, SlotHand } from './mapping';

// Fist and thumbs-up are not gestures: with one string per finger, curling fingers
// already slackens strings (a fist makes the puppet slump and bow).
export type GestureKind = 'namaste' | 'clap' | 'wave';

export type GestureEvent = { kind: GestureKind; slot?: Slot };

export type Shape = 'open' | 'fist' | 'thumbsUp' | 'other';

// Tuned for a laptop webcam at arm's length.
const COOLDOWN_MS: Record<GestureKind, number> = {
  namaste: 4000,
  clap: 1200,
  wave: 2500,
};
const WAVE_WINDOW_MS = 1200;
const WAVE_MIN_SWING = 0.03; // normalised frame widths per stroke
const WAVE_REVERSALS = 2;
const TOGETHER = 1.8; // palm distance in hand-sizes
const APART = 2.8;
const CLAP_WINDOW_MS = 350;
const NAMASTE_HOLD_MS = 600;
// Hands resting together right after a clap are not a namaste.
const NAMASTE_AFTER_CLAP_MS = 1500;

export function shapeOf(p: Vec[]): Shape {
  const fingers = extendedFingerCount(p);
  if (fingers >= 3) return 'open';
  if (fingers === 0) {
    const thumbUp =
      isThumbOut(p) && p[THUMB_TIP].y < p[INDEX_MCP].y - handSize(p) * 0.2;
    return thumbUp ? 'thumbsUp' : 'fist';
  }
  return 'other';
}

type SlotState = {
  shape: Shape;
  xs: { t: number; x: number }[];
};

const freshSlot = (): SlotState => ({ shape: 'other', xs: [] });

/**
 * Turns the per-frame hand stream into discrete, debounced gesture events.
 * Motion gestures (wave, clap, namaste) are read from short position histories;
 * each gesture has its own cooldown.
 */
export class GestureEngine {
  private slots: [SlotState, SlotState] = [freshSlot(), freshSlot()];
  private lastFired = new Map<string, number>();
  private lastApart = -Infinity;
  private togetherSince: number | null = null;

  private fire(out: GestureEvent[], t: number, kind: GestureKind, slot?: Slot) {
    const key = `${kind}:${slot ?? '-'}`;
    if (t - (this.lastFired.get(key) ?? -Infinity) < COOLDOWN_MS[kind]) return;
    this.lastFired.set(key, t);
    out.push({ kind, slot });
  }

  update(assigned: SlotHand[], t: number): GestureEvent[] {
    const out: GestureEvent[] = [];
    const seen = new Set<Slot>();

    // --- Two-hand gestures ---------------------------------------------------
    let together = false;
    if (assigned.length === 2) {
      const [a, b] = assigned.map((s) => s.hand.points);
      const size = (handSize(a) + handSize(b)) / 2;
      const d = dist(palmCenter(a), palmCenter(b)) / size;
      if (d > APART) this.lastApart = t;
      together = d < TOGETHER;
      if (together) {
        if (t - this.lastApart < CLAP_WINDOW_MS) this.fire(out, t, 'clap');
        this.togetherSince ??= t;
        const bothOpen = extendedFingerCount(a) >= 3 && extendedFingerCount(b) >= 3;
        const sinceClap = t - (this.lastFired.get('clap:-') ?? -Infinity);
        if (bothOpen && t - this.togetherSince > NAMASTE_HOLD_MS && sinceClap > NAMASTE_AFTER_CLAP_MS) {
          this.fire(out, t, 'namaste');
        }
      } else {
        this.togetherSince = null;
      }
    } else {
      this.togetherSince = null;
    }

    // --- Single-hand gestures (paused while the hands are pressed together) --
    for (const { slot, hand } of assigned) {
      seen.add(slot);
      const s = this.slots[slot];
      const shape = shapeOf(hand.points);
      s.shape = shape;
      if (together) continue;

      if (shape === 'open') {
        s.xs.push({ t, x: palmCenter(hand.points).x });
        s.xs = s.xs.filter((p) => t - p.t < WAVE_WINDOW_MS);
        if (countReversals(s.xs) >= WAVE_REVERSALS) {
          s.xs = [];
          this.fire(out, t, 'wave', slot);
        }
      } else {
        s.xs = [];
      }
    }

    for (const slot of [0, 1] as const) {
      if (!seen.has(slot)) this.slots[slot] = freshSlot();
    }
    return out;
  }

  reset() {
    this.slots = [freshSlot(), freshSlot()];
    this.lastApart = -Infinity;
    this.togetherSince = null;
  }
}

// Counts left/right direction changes whose strokes are big enough to be a wave.
function countReversals(xs: { x: number }[]): number {
  let reversals = 0;
  let dir = 0;
  let anchor = xs[0]?.x ?? 0;
  for (const { x } of xs) {
    const delta = x - anchor;
    if (Math.abs(delta) < WAVE_MIN_SWING) continue;
    const d = Math.sign(delta);
    if (dir !== 0 && d !== dir) reversals++;
    dir = d;
    anchor = x;
  }
  return reversals;
}
