import { REST_POSE, type PuppetPose } from './puppet-pose';

// Automatic, puppeteer-level performances. Each is a function of time that returns
// both puppets' poses (plus an optional prop), and a few timed narration beats for
// the Guru. While one runs, the puppets ignore the hands.

export type PerformanceId = 'ghoomar' | 'greeting' | 'jewel';

/** Where the jewel prop is: in a puppet's hand, or nowhere. */
export type JewelSpec = { holder: 0 | 1; hand: 'left' | 'right' } | null;

export type PerformanceFrame = { raja: PuppetPose; rani: PuppetPose; jewel: JewelSpec };

export type Performance = {
  id: PerformanceId;
  emoji: string;
  title: string;
  subtitle: string;
  /** Seconds. */
  duration: number;
  frame: (t: number) => PerformanceFrame;
  /** Narration notes for the Guru, at seconds from the start. */
  beats: { t: number; note: string }[];
};

export const PERFORMANCE_PREFIX = '[PERFORMANCE]';

type Pose = Partial<PuppetPose>;
type Key = [number, Pose];

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const ease = (u: number) => (1 - Math.cos(Math.PI * clamp01(u))) / 2;
const RAJA_X = 380;
const RANI_X = 620;

/** Keyframe track: values carry forward between keys and are eased in between. */
function track(keys: Key[], start: Pose): (t: number) => PuppetPose {
  const resolved: [number, PuppetPose][] = [];
  let acc: PuppetPose = { ...REST_POSE, ...start };
  for (const [t, p] of keys) {
    acc = { ...acc, ...p };
    resolved.push([t, acc]);
  }
  return (t) => {
    if (t <= resolved[0][0]) return { ...resolved[0][1] };
    for (let i = 0; i < resolved.length - 1; i++) {
      const [t0, a] = resolved[i];
      const [t1, b] = resolved[i + 1];
      if (t <= t1) {
        const w = ease((t - t0) / (t1 - t0));
        const out = { ...a };
        (Object.keys(b) as (keyof PuppetPose)[]).forEach((k) => {
          out[k] = a[k] + (b[k] - a[k]) * w;
        });
        return out;
      }
    }
    return { ...resolved[resolved.length - 1][1] };
  };
}

/** The small, constant motion of a puppet on strings: breath, sway, skirt. */
function life(p: PuppetPose, t: number, phase: number, amount = 1): PuppetPose {
  return {
    ...p,
    bob: p.bob + 2.5 * amount * Math.sin(2.3 * t + phase),
    skirt: p.skirt + 4 * amount * Math.sin(1.8 * t + phase),
    head: p.head + 2 * amount * Math.sin(1.2 * t + phase),
    tilt: p.tilt + 1.5 * amount * Math.sin(0.9 * t + phase),
  };
}

/** A walking puppet hops on its strings and its skirt swings with each step. */
function walking(p: PuppetPose, t: number, speed: number): PuppetPose {
  const step = Math.abs(Math.sin(t * Math.PI * 2.2));
  return {
    ...p,
    bob: p.bob - step * 9 * speed,
    skirt: p.skirt + 10 * speed * Math.sin(t * Math.PI * 2.2),
    tilt: p.tilt + 3 * speed * Math.sin(t * Math.PI * 2.2),
  };
}

/** String tension follows the pose, so the stage strings look right during a show. */
function withPulls(p: PuppetPose): PuppetPose {
  return {
    ...p,
    pullLeft: clamp01((p.lArm - 6) / 130),
    pullRight: clamp01((p.rArm - 6) / 130),
    pullHead: clamp01(1 - p.headDroop),
    pullBody: clamp01(1 - p.bow),
    pullSkirt: clamp01(p.flare),
  };
}

// Hands pressed together at the chest (namaste), and a deep bow.
const NAMASTE: Pose = { lArm: 20, lFore: -130, rArm: 20, rFore: -130 };
const BOW: Pose = { ...NAMASTE, bow: 1, headDroop: 1, tilt: 0 };
const UPRIGHT: Pose = { bow: 0, headDroop: 0 };
const ARMS_DOWN: Pose = { lArm: 14, lFore: 10, rArm: 14, rFore: 10 };

// --- Ghoomar dance -----------------------------------------------------------

const ghoomar: Performance = {
  id: 'ghoomar',
  emoji: '💃',
  title: 'Ghoomar dance',
  subtitle: 'The Rani spins, the Raja keeps the beat',
  duration: 22,
  frame: (t) => {
    const intro = ease(t / 2); // settle into position
    const outro = ease((t - 18) / 1.5); // into the bow
    const dancing = Math.min(intro, 1 - outro);
    const beat = Math.sin(t * Math.PI * 2); // 1 Hz
    const spin = Math.sin(t * Math.PI * 2.6);

    const rajaBase: PuppetPose = {
      ...REST_POSE,
      x: RAJA_X + 30 + 45 * Math.sin(t * 0.6) * dancing,
      bob: -12 * Math.abs(Math.sin(t * Math.PI * 2)) * dancing,
      // Clapping the dhol rhythm: arms swing up on alternate beats.
      lArm: 20 + (70 + 40 * Math.max(0, beat)) * dancing,
      lFore: 10 + 50 * dancing,
      rArm: 20 + (70 + 40 * Math.max(0, -beat)) * dancing,
      rFore: 10 + 50 * dancing,
      tilt: 7 * Math.sin(t * Math.PI) * dancing,
      head: 6 * Math.sin(t * Math.PI + 1) * dancing,
      skirt: 10 * beat * dancing,
      flare: 0.2 + 0.3 * dancing,
    };
    const raniBase: PuppetPose = {
      ...REST_POSE,
      x: RANI_X - 20 + 60 * Math.sin(t * 0.7) * dancing,
      bob: -6 * Math.abs(spin) * dancing,
      // Graceful raised arms, wrists turning.
      lArm: 20 + 110 * dancing,
      lFore: 25 + 25 * Math.sin(t * 3) * dancing,
      rArm: 20 + 110 * dancing,
      rFore: 25 + 25 * Math.sin(t * 3 + 1) * dancing,
      tilt: 8 * Math.sin(t * Math.PI * 1.3) * dancing,
      head: -6 * Math.sin(t * Math.PI * 1.3) * dancing,
      // The ghera whirls faster and wider through the dance.
      skirt: 34 * spin * dancing * (0.6 + 0.4 * clamp01((t - 8) / 6)),
      flare: 0.3 + 0.7 * dancing * (0.5 + 0.5 * Math.abs(spin)),
    };

    const finale = track([[0, UPRIGHT], [1.5, BOW], [3, BOW], [4, UPRIGHT]], {});
    const f = finale(Math.max(0, t - 18));
    const mix = (p: PuppetPose): PuppetPose => {
      if (t < 18) return p;
      const out = { ...p };
      (['lArm', 'lFore', 'rArm', 'rFore', 'bow', 'headDroop'] as const).forEach((k) => {
        out[k] = p[k] + (f[k] - p[k]) * outro;
      });
      return out;
    };
    return {
      raja: withPulls(life(mix(rajaBase), t, 0, 0.6)),
      rani: withPulls(life(mix(raniBase), t, 1.7, 0.6)),
      jewel: null,
    };
  },
  beats: [
    { t: 0, note: 'The puppets begin a ghoomar dance, about twenty seconds long. Announce it with excitement in one short sentence.' },
    { t: 9, note: 'The Rani spins faster and her ghera flares while the Raja keeps the dhol beat. Cheer them on in one short sentence.' },
    { t: 18, note: 'The dance ends with a namaste bow. Ask the audience for a big clap in one short sentence.' },
  ],
};

// --- Royal greeting ----------------------------------------------------------

const rajaGreet = track(
  [
    [0, { x: 240, ...ARMS_DOWN }],
    [3, { x: 420 }],
    [3.6, { lArm: 150, lFore: 20 }],
    [6, { lArm: 150 }],
    [6.6, { ...NAMASTE }],
    [7.4, { ...BOW }],
    [9, { ...BOW }],
    [10, { ...UPRIGHT, lArm: 90, lFore: 30, rArm: 90, rFore: 30 }],
    [12, { ...ARMS_DOWN }],
  ],
  {},
);
const raniGreet = track(
  [
    [0, { x: 760, ...ARMS_DOWN }],
    [3, { x: 580 }],
    [3.6, { rArm: 150, rFore: 20 }],
    [6, { rArm: 150 }],
    [6.6, { ...NAMASTE }],
    [7.4, { ...BOW }],
    [9, { ...BOW }],
    [10, { ...UPRIGHT, lArm: 90, lFore: 30, rArm: 90, rFore: 30, flare: 0.8 }],
    [12, { ...ARMS_DOWN, flare: 0.2 }],
  ],
  {},
);

const greeting: Performance = {
  id: 'greeting',
  emoji: '🙏',
  title: 'Royal greeting',
  subtitle: 'Khamma ghani! The royals welcome you',
  duration: 12,
  frame: (t) => {
    const wave = 25 + 30 * Math.sin(t * 13);
    let raja = rajaGreet(t);
    let rani = raniGreet(t);
    if (t < 3) {
      raja = walking(raja, t, 1);
      rani = walking(rani, t + 0.3, 1);
    }
    if (t > 3.6 && t < 6) {
      raja = { ...raja, lFore: wave };
      rani = { ...rani, rFore: wave };
    }
    return { raja: withPulls(life(raja, t, 0)), rani: withPulls(life(rani, t, 1.7)), jewel: null };
  },
  beats: [
    { t: 0, note: 'The Raja and the Rani step forward to greet the audience. Introduce them grandly in one short sentence.' },
    { t: 6, note: 'They bow with a namaste. Say "Khamma ghani!" and welcome everyone in one short sentence.' },
  ],
};

// --- Mini story: the lost jewel ----------------------------------------------

const rajaJewel = track(
  [
    [0, { x: 160, ...ARMS_DOWN }],
    [5, { x: 380 }],
    // Searching left and right, peering at the ground.
    [7.5, { x: 290, head: -10 }],
    [9, { bow: 0.7, headDroop: 0.8 }],
    [10.5, { ...UPRIGHT, x: 300, head: 0 }],
    [12.5, { x: 470, head: 10 }],
    [14, { bow: 0.7, headDroop: 0.8 }],
    [15, { bow: 1, headDroop: 1 }],
    // Finds it, and leaps with the jewel held high.
    [16.5, { ...UPRIGHT, head: 0 }],
    [17.5, { lArm: 150, lFore: 15 }],
    [20, { lArm: 150 }],
    // Walks to the Rani and offers it with a bow.
    [21, { lArm: 40, lFore: 20 }],
    [23.5, { x: 520 }],
    [24.5, { bow: 0.6, headDroop: 0.6, rArm: 70, rFore: 30 }],
    [26, { bow: 0.6, rArm: 70 }],
    [26.8, { ...UPRIGHT, rArm: 20, rFore: 10 }],
    // Dances with her, then the final bow together.
    [29, { x: 470, lArm: 110, rArm: 110, lFore: 40, rFore: 40 }],
    [33, { x: 450 }],
    [34, { ...NAMASTE }],
    [35, { ...BOW }],
    [37, { ...BOW }],
    [38, { ...UPRIGHT, ...ARMS_DOWN }],
  ],
  {},
);
const raniJewel = track(
  [
    // Sad: head hung, hands to her face.
    [0, { x: 640, headDroop: 0.7, bow: 0.3, lArm: 30, lFore: -115, rArm: 30, rFore: -115 }],
    [6, { headDroop: 0.6 }],
    [8, { x: 660, tilt: -5, headDroop: 0.3, bow: 0, lArm: 60, lFore: 40, rArm: 60, rFore: 40 }],
    [11, { x: 620, tilt: 5 }],
    [14, { tilt: 0, ...ARMS_DOWN, headDroop: 0.4 }],
    // Sees the jewel: surprise!
    [17.5, { headDroop: 0, rArm: 120, rFore: 40, lArm: 120, lFore: 40 }],
    [21, { ...ARMS_DOWN }],
    [23.5, { x: 650 }],
    // Takes it, nods, and twirls with joy.
    [26, { lArm: 70, lFore: 30 }],
    [26.8, { lArm: 130, lFore: 20 }],
    [29, { flare: 1, lArm: 110, rArm: 110 }],
    [33, { x: 600, flare: 0.6 }],
    [34, { ...NAMASTE, flare: 0.3 }],
    [35, { ...BOW }],
    [37, { ...BOW }],
    [38, { ...UPRIGHT, ...ARMS_DOWN, flare: 0.15 }],
  ],
  {},
);

const jewel: Performance = {
  id: 'jewel',
  emoji: '💎',
  title: 'Mini story',
  subtitle: 'The Rani’s lost jewel',
  duration: 38,
  frame: (t) => {
    let raja = rajaJewel(t);
    let rani = raniJewel(t);
    if (t < 5 || (t > 5 && t < 7.5) || (t > 10.5 && t < 12.5) || (t > 21 && t < 23.5)) raja = walking(raja, t, 0.8);
    if (t > 17.5 && t < 20) raja = { ...raja, bob: raja.bob - 45 * Math.sin(((t - 17.5) / 2.5) * Math.PI) };
    if (t > 26.8 && t < 29) rani = { ...rani, skirt: rani.skirt + 34 * Math.sin((t - 26.8) * 9) };
    if (t > 29 && t < 33) {
      const sway = Math.sin(t * Math.PI);
      raja = { ...raja, tilt: raja.tilt + 6 * sway, bob: raja.bob - 6 * Math.abs(sway) };
      rani = { ...rani, tilt: rani.tilt + 6 * sway, skirt: rani.skirt + 20 * sway };
    }
    if (t > 24.5 && t < 26.8) rani = { ...rani, headDroop: 0.35 + 0.35 * Math.sin((t - 24.5) * 8) };
    const jewelSpec: JewelSpec =
      t >= 16.5 && t < 26 ? { holder: 0, hand: t < 21 ? 'left' : 'right' } : t >= 26 ? { holder: 1, hand: 'left' } : null;
    return { raja: withPulls(life(raja, t, 0)), rani: withPulls(life(rani, t, 1.7)), jewel: jewelSpec };
  },
  beats: [
    { t: 0, note: 'Scene 1 of 5 of a tiny story, "The Lost Jewel": the Rani is sad because she has lost her precious jewel, and the Raja walks in. Narrate in one short sentence.' },
    { t: 7, note: 'Scene 2 of 5: the Raja searches the desert stage high and low, peering into the sand. One short sentence.' },
    { t: 15.5, note: 'Scene 3 of 5: the Raja finds the sparkling jewel and leaps for joy! One short, excited sentence.' },
    { t: 22, note: 'Scene 4 of 5: the Raja bows and returns the jewel, and the Rani twirls with happiness. One short sentence.' },
    { t: 30.5, note: 'Scene 5 of 5: they dance together and take a bow. End the tale with a one-line moral and ask for applause.' },
  ],
};

export const PERFORMANCES: Performance[] = [ghoomar, greeting, jewel];

export function performanceById(id: PerformanceId): Performance {
  return PERFORMANCES.find((p) => p.id === id)!;
}
