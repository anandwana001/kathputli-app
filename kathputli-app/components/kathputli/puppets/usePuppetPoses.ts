'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import type { PuppetControl } from '@/lib/hands/mapping';
import { ACTION_MS, type PuppetAction, type ShowBus } from '@/lib/show/bus';
import { performanceById, type JewelSpec } from '@/lib/show/performances';
import { REST_POSE, type PuppetPose } from '@/lib/show/puppet-pose';

export const RAJA_HOME_X = 380;
export const RANI_HOME_X = 620;
const HOMES = [RAJA_HOME_X, RANI_HOME_X] as const;
// Each puppet owns one lane of the stage so the two never collide, and each lane
// maps from an overlapping band of the camera frame (mirrored, normalised).
const LANES = [
  { stage: [220, 470], frame: [0.08, 0.62] },
  { stage: [530, 780], frame: [0.38, 0.92] },
] as const;
// Natural wrist angle wobble is ignored; only a deliberate tilt sways the puppet.
const ROLL_DEAD_ZONE = 12;
const PHASES = [0, 1.7] as const;

/** Normalised (0..1) pointer position over the stage, or null when away. */
export type StagePointer = { x: number; y: number } | null;

type Options = {
  /** 0 = still, 1 = normal idle sway, >1 = livelier (e.g. while the Guru speaks). */
  energy: number;
  /** Mouse fallback: each half of the stage drives one puppet. Hands win when present. */
  pointer: StagePointer;
  /** Hand controls and queued actions, written by the hand tracker. */
  bus: RefObject<ShowBus>;
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const lerp = (a: number, b: number, w: number) => a + (b - a) * w;

// Idle choreography: layered sines with different periods so the two puppets
// never move in lockstep.
function idlePose(t: number, home: number, phase: number, e: number): PuppetPose {
  return {
    ...REST_POSE,
    x: home + 12 * e * Math.sin(0.55 * t + phase),
    bob: 5 * e * Math.sin(1.7 * t + phase),
    tilt: 3 * e * Math.sin(0.9 * t + phase),
    head: 5 * e * Math.sin(1.1 * t + phase + 1),
    lArm: 18 + 14 * e * Math.sin(1.3 * t + phase),
    lFore: 12 + 18 * e * Math.sin(1.6 * t + phase + 0.5),
    rArm: 18 + 14 * e * Math.sin(1.25 * t + phase + 2),
    rFore: 12 + 18 * e * Math.sin(1.55 * t + phase + 2.5),
    skirt: 5 * e * Math.sin(1.9 * t + phase + 0.8),
    flare: 0.15 + 0.1 * e * Math.sin(1.4 * t + phase),
  };
}

// Pointer → pose: horizontal position moves the puppet, height raises the arms.
function pointerPose(t: number, home: number, px: number, py: number, phase: number): PuppetPose {
  const raise = clamp(1 - py, 0, 1); // top of stage = arms up
  return {
    ...REST_POSE,
    x: home + (px - 0.5) * 220,
    bob: 6 * Math.sin(2.2 * t + phase) - raise * 14,
    tilt: (px - 0.5) * 14,
    head: (px - 0.5) * -10,
    lArm: 15 + raise * 120,
    lFore: 10 + raise * 40,
    rArm: 15 + raise * 120,
    rFore: 10 + raise * 40,
    skirt: (px - 0.5) * -18,
    pullLeft: 0.3 + raise * 0.7,
    pullRight: 0.3 + raise * 0.7,
  };
}

// Hand → pose, one finger per string like a real takla:
//   palm         → the takla itself: slide, lift, tilt the whole puppet
//   thumb        → head string: tuck the thumb and the head nods down
//   index/pinky  → arm strings: each raises the arm on its own side of the screen
//   middle       → body string: curl it and the puppet bows forward
//   ring         → skirt string: straighten it and the ghera flares out
function handPose(t: number, slot: 0 | 1, c: PuppetControl): PuppetPose {
  const { head, leftArm, body, skirt } = c.pulls;
  const rightArm = c.pulls.rightArm;
  // A slightly bent middle finger is normal; only a clear curl starts the bow.
  const bow = clamp((0.65 - body) / 0.65, 0, 1);
  const lane = LANES[slot];
  const u = clamp((c.palm.x - lane.frame[0]) / (lane.frame[1] - lane.frame[0]), 0, 1);
  const roll = Math.sign(c.roll) * Math.max(0, Math.abs(c.roll) - ROLL_DEAD_ZONE);
  return {
    ...REST_POSE,
    x: lerp(lane.stage[0], lane.stage[1], u),
    bob: clamp(-c.lift * 48, -48, 36) + 2.5 * Math.sin(2.1 * t + PHASES[slot]),
    tilt: clamp(roll * 0.4, -16, 16),
    head: clamp(roll * 0.25, -10, 10),
    lArm: 6 + leftArm * 130,
    lFore: 6 + leftArm * 40,
    rArm: 6 + rightArm * 130,
    rFore: 6 + rightArm * 40,
    skirt: 0,
    headDroop: Math.max(1 - head, bow * 0.7),
    bow,
    flare: skirt,
    pullHead: head,
    pullLeft: leftArm,
    pullBody: body,
    pullSkirt: skirt,
    pullRight: rightArm,
  };
}

// Layer a choreographed move over the base pose. p runs 0 → 1 over the action.
function applyAction(base: PuppetPose, a: PuppetAction, p: number, t: number, slot: 0 | 1): PuppetPose {
  const arc = Math.sin(Math.PI * p); // 0 → 1 → 0
  const ease = clamp(Math.min(p, 1 - p) / 0.15, 0, 1); // quick in/out ramp
  const o = { ...base };
  switch (a.kind) {
    case 'bow': // hands pressed together at the chest, dip forward
      o.lArm = lerp(base.lArm, 20, ease);
      o.lFore = lerp(base.lFore, -130, ease);
      o.rArm = lerp(base.rArm, 20, ease);
      o.rFore = lerp(base.rFore, -130, ease);
      o.tilt = lerp(base.tilt, 0, ease);
      o.bow = lerp(base.bow, 1, arc);
      o.headDroop = lerp(base.headDroop, 1, arc);
      break;
    case 'wave': {
      // The outer arm (Raja's left, Rani's right) waves.
      const swing = 22 + 30 * Math.sin(14 * t);
      if (slot === 0) {
        o.lArm = lerp(base.lArm, 150, ease);
        o.lFore = lerp(base.lFore, swing, ease);
      } else {
        o.rArm = lerp(base.rArm, 150, ease);
        o.rFore = lerp(base.rFore, swing, ease);
      }
      break;
    }
    case 'jump':
      o.bob = base.bob - 60 * arc;
      o.lArm = lerp(base.lArm, 140, arc);
      o.rArm = lerp(base.rArm, 140, arc);
      o.skirt = base.skirt + 18 * Math.sin(p * Math.PI * 4);
      break;
    case 'nod':
      o.bob = base.bob + 8 * Math.abs(Math.sin(p * Math.PI * 3)) * (1 - p);
      o.head = base.head + 12 * Math.sin(p * Math.PI * 3) * (1 - p);
      break;
    case 'twirl':
      o.skirt = base.skirt + 32 * Math.sin(p * Math.PI * 6) * (1 - p * 0.6);
      o.tilt = base.tilt + 7 * Math.sin(p * Math.PI * 6) * (1 - p);
      o.lArm = lerp(base.lArm, 100, arc);
      o.rArm = lerp(base.rArm, 100, arc);
      o.flare = lerp(base.flare, 1, arc);
      break;
  }
  return o;
}

// Exponential approach toward the target so poses never snap.
function approach(cur: PuppetPose, target: PuppetPose, k: number): PuppetPose {
  const out = { ...cur };
  (Object.keys(target) as (keyof PuppetPose)[]).forEach((key) => {
    out[key] = cur[key] + (target[key] - cur[key]) * k;
  });
  return out;
}

export type PuppetFrame = { poses: [PuppetPose, PuppetPose]; jewel: JewelSpec };

export function usePuppetPoses({ energy, pointer, bus }: Options): PuppetFrame {
  const [frame, setFrame] = useState<PuppetFrame>(() => ({
    poses: [
      { ...REST_POSE, x: RAJA_HOME_X },
      { ...REST_POSE, x: RANI_HOME_X },
    ],
    jewel: null,
  }));
  // The animation loop reads the latest inputs from a ref so it never restarts.
  const inputs = useRef({ energy, pointer });
  useEffect(() => {
    inputs.current = { energy, pointer };
  }, [energy, pointer]);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let current: [PuppetPose, PuppetPose] | null = null;
    const prevX: [number, number] = [RAJA_HOME_X, RANI_HOME_X];
    const skirtVel: [number, number] = [0, 0];

    const tick = (now: number) => {
      const t = now / 1000;
      const { energy: e, pointer: p } = inputs.current;
      const amp = reduced ? 0 : e;
      const showBus = bus.current;
      showBus.actions = showBus.actions.filter((a) => now - a.start < ACTION_MS[a.kind]);

      // An automatic performance takes over the strings from the hands.
      const running = showBus.performance;
      if (running) {
        const show = performanceById(running.id);
        const elapsed = (now - running.start) / 1000;
        if (elapsed < show.duration) {
          const f = show.frame(elapsed);
          const targets: [PuppetPose, PuppetPose] = [f.raja, f.rani];
          current = current
            ? [approach(current[0], targets[0], 0.35), approach(current[1], targets[1], 0.35)]
            : targets;
          setFrame({ poses: current, jewel: f.jewel });
          raf = requestAnimationFrame(tick);
          return;
        }
      }

      const targets = ([0, 1] as const).map((slot) => {
        const control = showBus.controls[slot];
        let target: PuppetPose;
        if (control) {
          target = handPose(t, slot, control);
        } else if (p && (slot === 0 ? p.x < 0.5 : p.x >= 0.5)) {
          const px = slot === 0 ? p.x * 2 : (p.x - 0.5) * 2;
          target = pointerPose(t, HOMES[slot], px, p.y, PHASES[slot]);
        } else {
          target = idlePose(t, HOMES[slot], PHASES[slot], amp);
        }

        // Fast sideways moves flare the ghera skirt the other way, then it settles.
        const vx = target.x - prevX[slot];
        prevX[slot] = target.x;
        skirtVel[slot] = lerp(skirtVel[slot], clamp(-vx * 2.2, -26, 26), 0.2);
        target.skirt += skirtVel[slot];

        for (const a of showBus.actions) {
          if (a.slot === slot) {
            target = applyAction(target, a, (now - a.start) / ACTION_MS[a.kind], t, slot);
          }
        }
        return target;
      }) as [PuppetPose, PuppetPose];

      current = current
        ? [approach(current[0], targets[0], 0.25), approach(current[1], targets[1], 0.25)]
        : targets;
      setFrame({ poses: current, jewel: null });
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [bus]);

  return frame;
}
