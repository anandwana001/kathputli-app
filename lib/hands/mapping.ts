import {
  fingerStraightness,
  handRoll,
  handSize,
  palmCenter,
  thumbReach,
  type TrackedHand,
  type Vec,
} from './geometry';
import { OneEuro } from './one-euro';
import type { StringPulls } from './strings';

/** Puppet slots: 0 = Raja (viewer's left hand), 1 = Rani (viewer's right hand). */
export type Slot = 0 | 1;

/** What one hand is asking its puppet to do, already smoothed. */
export type PuppetControl = {
  /** Palm position, mirrored & normalised (0..1). The palm is the takla. */
  palm: Vec;
  /** -1 (hand low) .. 1 (hand high) relative to the middle of the frame. */
  lift: number;
  /** Hand roll in degrees, 0 = upright. Tilts the takla. */
  roll: number;
  /** Pull on each of the five strings (see lib/hands/strings.ts). */
  pulls: StringPulls;
  /** Which finger works the screen-left arm string (the other works the right). */
  leftArmFinger: 'index' | 'pinky';
};

export type SlotHand = { slot: Slot; hand: TrackedHand };

// Keep a puppet "held" briefly after its hand drops out so one missed frame
// doesn't make it snap back to idle.
const HOLD_MS = 350;

/**
 * Learns each finger's own range of motion as the viewer moves (people's hands and
 * cameras differ), so "fully curled" and "fully straight" always map to 0 and 1.
 * The range relaxes back toward the defaults so one glitchy frame can't stretch it forever.
 */
class RangeCalibrator {
  private lo: number;
  private hi: number;

  constructor(
    private readonly defLo: number,
    private readonly defHi: number,
  ) {
    this.lo = defLo;
    this.hi = defHi;
  }

  normalise(v: number): number {
    this.lo = Math.min(this.lo, v);
    this.hi = Math.max(this.hi, v);
    this.lo += (this.defLo - this.lo) * 0.002;
    this.hi += (this.defHi - this.hi) * 0.002;
    const span = Math.max(0.2, this.hi - this.lo);
    const n = (v - this.lo) / span;
    // A small dead band at both ends so a relaxed hand reads as fully on / off.
    return Math.max(0, Math.min(1, (n - 0.1) / 0.8));
  }
}

const FINGERS = ['index', 'middle', 'ring', 'pinky'] as const;

class SlotFilter {
  private fx = new OneEuro(1.0, 0.04);
  private fy = new OneEuro(1.0, 0.04);
  private froll = new OneEuro(0.8, 0.01);
  private fThumb = new OneEuro(1.5, 0.02);
  private fFingers = FINGERS.map(() => new OneEuro(1.5, 0.02));
  private calThumb = new RangeCalibrator(0.3, 0.8);
  private calFingers = FINGERS.map(() => new RangeCalibrator(0.5, 0.97));
  lastSeen = -Infinity;
  last: PuppetControl | null = null;

  update(hand: TrackedHand, t: number): PuppetControl {
    const p = hand.points;
    const palm = palmCenter(p);
    const thumb = this.fThumb.filter(this.calThumb.normalise(thumbReach(p)), t);
    const [index, middle, ring, pinky] = FINGERS.map((_, i) =>
      this.fFingers[i].filter(
        this.calFingers[i].normalise(fingerStraightness(p, i as 0 | 1 | 2 | 3)),
        t,
      ),
    );
    // Like the takla's side strings: whichever of index / pinky is on the left of
    // the screen works the puppet's left arm, so the string never crosses over.
    const indexLeft = p[8].x < p[20].x;
    const x = this.fx.filter(palm.x, t);
    const y = this.fy.filter(palm.y, t);
    this.last = {
      palm: { x, y },
      lift: Math.max(-1, Math.min(1, (0.55 - y) / 0.35)),
      roll: this.froll.filter(handRoll(p), t),
      pulls: {
        head: thumb,
        leftArm: indexLeft ? index : pinky,
        body: middle,
        skirt: ring,
        rightArm: indexLeft ? pinky : index,
      },
      leftArmFinger: indexLeft ? 'index' : 'pinky',
    };
    this.lastSeen = t;
    return this.last;
  }

  current(t: number): PuppetControl | null {
    if (t - this.lastSeen > HOLD_MS) {
      if (this.last) this.reset();
      return null;
    }
    return this.last;
  }

  reset() {
    [this.fx, this.fy, this.froll, this.fThumb, ...this.fFingers].forEach((f) => f.reset());
    this.last = null;
  }
}

/**
 * Assigns tracked hands to the two puppets and turns them into smoothed controls.
 * Two hands: the one further left on screen drives the Raja. One hand: it keeps
 * the puppet it was already driving, otherwise picks by which half of the frame it is in.
 */
export class HandMapper {
  private filters: [SlotFilter, SlotFilter] = [new SlotFilter(), new SlotFilter()];
  private lastX: [number | null, number | null] = [null, null];

  update(hands: TrackedHand[], t: number) {
    // Ignore tiny detections (far-away hands in the background).
    const usable = hands
      .filter((h) => handSize(h.points) > 0.05)
      .sort((a, b) => palmCenter(a.points).x - palmCenter(b.points).x)
      .slice(0, 2);

    const assigned: SlotHand[] = [];
    if (usable.length === 2) {
      assigned.push({ slot: 0, hand: usable[0] }, { slot: 1, hand: usable[1] });
    } else if (usable.length === 1) {
      const x = palmCenter(usable[0].points).x;
      const near = ([0, 1] as const).find((s) => {
        const lx = this.lastX[s];
        return lx !== null && t - this.filters[s].lastSeen < HOLD_MS && Math.abs(lx - x) < 0.18;
      });
      assigned.push({ slot: near ?? (x < 0.5 ? 0 : 1), hand: usable[0] });
    }

    for (const { slot, hand } of assigned) {
      this.filters[slot].update(hand, t);
      this.lastX[slot] = palmCenter(hand.points).x;
    }

    const controls: [PuppetControl | null, PuppetControl | null] = [
      this.filters[0].current(t),
      this.filters[1].current(t),
    ];
    return { controls, assigned };
  }

  reset() {
    this.filters.forEach((f) => f.reset());
    this.lastX = [null, null];
  }
}
