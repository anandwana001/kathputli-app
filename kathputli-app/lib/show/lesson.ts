import type { GestureEvent } from '@/lib/hands/gestures';
import type { PuppetControl } from '@/lib/hands/mapping';
import type { StringPart } from '@/lib/hands/strings';

// The Guru's kathputli school: one step per string, checked live from the hand
// tracker, then a small performance before the story begins.

export type Controls = [PuppetControl | null, PuppetControl | null];

/** A live reading for the lesson card: where the finger is now, and the target zone. */
export type LessonMeter = { value: number; low: number; high: number };

export type StepState = {
  done: boolean;
  /** 0..1 progress toward finishing the step. */
  progress: number;
  meter?: LessonMeter;
  /** e.g. "1 / 2" for repetitions. */
  count?: string;
};

export interface StepDetector {
  update(controls: Controls, t: number): StepState;
  onGesture?(event: GestureEvent): void;
}

export type LessonStep = {
  id: string;
  title: string;
  /** Finger shown on the lesson card. */
  finger: string;
  /** Strings to highlight on stage and on the hand overlay. */
  focus: StringPart[];
  /** What the lesson card tells the student to do. */
  instruction: string;
  /** What the Guru should teach (sent as a [LESSON] note; the Guru words it). */
  teach: string;
  /** A single extra tip if the student is stuck. */
  hint: string;
  detector: () => StepDetector;
};

const present = (c: Controls) => c.filter((x): x is PuppetControl => x !== null);

/** Hands held up in view for a moment (one hand is accepted after a while). */
function presence(): StepDetector {
  let since: number | null = null;
  let oneSince: number | null = null;
  return {
    update(c, t) {
      const n = present(c).length;
      if (n === 2) since ??= t;
      else since = null;
      if (n >= 1) oneSince ??= t;
      else oneSince = null;
      const two = since === null ? 0 : (t - since) / 1200;
      const one = oneSince === null ? 0 : (t - oneSince) / 4000;
      const progress = Math.min(1, Math.max(two, one));
      return { done: progress >= 1, progress };
    },
  };
}

/** Sweep the palm (the takla) around: left/right and up/down. */
function takla(): StepDetector {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  return {
    update(c) {
      for (const h of present(c)) {
        minX = Math.min(minX, h.palm.x);
        maxX = Math.max(maxX, h.palm.x);
        minY = Math.min(minY, h.palm.y);
        maxY = Math.max(maxY, h.palm.y);
      }
      const xr = Number.isFinite(minX) ? maxX - minX : 0;
      const yr = Number.isFinite(minY) ? maxY - minY : 0;
      const progress = Math.min(1, (Math.min(1, xr / 0.25) + Math.min(1, yr / 0.18)) / 2);
      return { done: progress >= 1, progress };
    },
  };
}

/**
 * Let a string go slack, then pull it, `times` times. Either hand counts.
 * `holdLowMs` asks the student to hold the slack position briefly (e.g. a bow).
 */
function cycle(part: StringPart, times: number, { low = 0.3, high = 0.7, holdLowMs = 0 } = {}): StepDetector {
  const state = [
    { phase: 'low' as 'low' | 'high', lowSince: null as number | null, count: 0 },
    { phase: 'low' as 'low' | 'high', lowSince: null as number | null, count: 0 },
  ];
  let lastValue = 0.5;
  return {
    update(c, t) {
      c.forEach((h, slot) => {
        if (!h) return;
        const v = h.pulls[part];
        lastValue = v;
        const s = state[slot];
        if (s.phase === 'low') {
          if (v < low) {
            s.lowSince ??= t;
            if (t - s.lowSince >= holdLowMs) s.phase = 'high';
          } else {
            s.lowSince = null;
          }
        } else if (v > high) {
          s.count++;
          s.phase = 'low';
          s.lowSince = null;
        }
      });
      const best = state.reduce((a, b) => (b.count > a.count || (b.count === a.count && b.phase === 'high') ? b : a));
      const count = Math.min(times, best.count);
      const half = best.phase === 'high' && count < times ? 0.5 : 0;
      return {
        done: count >= times,
        progress: Math.min(1, (count + half) / times),
        meter: { value: lastValue, low, high },
        count: times > 1 ? `${count} / ${times}` : undefined,
      };
    },
  };
}

/** Both arm strings, one cycle each. */
function arms(): StepDetector {
  const left = cycle('leftArm', 1);
  const right = cycle('rightArm', 1);
  return {
    update(c, t) {
      const l = left.update(c, t);
      const r = right.update(c, t);
      return {
        done: l.done && r.done,
        progress: (l.progress + r.progress) / 2,
        count: `${l.done ? '✓' : '·'} left  ${r.done ? '✓' : '·'} right`,
      };
    },
  };
}

/** Finish with a real move: wave to the audience. */
function waveHello(): StepDetector {
  let waved = false;
  return {
    update() {
      return { done: waved, progress: waved ? 1 : 0 };
    },
    onGesture(e) {
      if (e.kind === 'wave') waved = true;
    },
  };
}

export const LESSON_STEPS: LessonStep[] = [
  {
    id: 'hands',
    title: 'Raise your hands',
    finger: 'Both hands',
    focus: [],
    instruction: 'Hold both hands up in front of the camera, palms facing it.',
    teach: '', // the greeting already asks for this
    hint: 'The student cannot get their hands seen. Tell them to hold both hands up at chest height, an arm’s length from the camera, palms facing it.',
    detector: presence,
  },
  {
    id: 'takla',
    title: 'The takla',
    finger: 'Palm',
    focus: [],
    instruction: 'Your palm is the takla. Move your hands left and right, then up and down.',
    teach: 'Teach the takla: their palm is the wooden control bar. Moving the palm walks the puppet across the stage, raising it lifts the puppet. Ask them to move their hands left and right, then up and down.',
    hint: 'Encourage bigger moves: sweep the hands across the camera and up and down.',
    detector: takla,
  },
  {
    id: 'head',
    title: 'Thumb → head',
    finger: 'Thumb',
    focus: ['head'],
    instruction: 'Tuck your thumb into your palm (the head nods), then stretch it out (the head rises). Twice.',
    teach: 'Teach the thumb: it works the gold head string. Tuck the thumb in and the puppet nods its head, stretch it out and the head rises. Ask them to make the puppet nod twice.',
    hint: 'Tip: fold the thumb right across the palm, then open it wide like a hitchhiker.',
    detector: () => cycle('head', 2),
  },
  {
    id: 'arms',
    title: 'Index & pinky → arms',
    finger: 'Index and pinky',
    focus: ['leftArm', 'rightArm'],
    instruction: 'Curl and straighten the finger on each side of your hand to raise each arm.',
    teach: 'Teach the arm strings: the index and little finger each work the arm on their side. Straighten a finger and that arm rises, curl it and the arm drops. Ask them to raise the left arm, then the right.',
    hint: 'Tip: keep the other fingers still and curl just one outer finger at a time.',
    detector: arms,
  },
  {
    id: 'body',
    title: 'Middle → bow',
    finger: 'Middle finger',
    focus: ['body'],
    instruction: 'Curl your middle finger and hold it: the puppet bows. Straighten it to stand tall.',
    teach: 'Teach the middle finger: it works the cream body string. Curl it and the puppet bows to the audience, straighten it and the puppet stands tall. Ask them to take a slow bow.',
    hint: 'Tip: curl the middle finger down towards the palm and hold it for a heartbeat before straightening.',
    detector: () => cycle('body', 1, { low: 0.3, high: 0.65, holdLowMs: 500 }),
  },
  {
    id: 'skirt',
    title: 'Ring → ghera',
    finger: 'Ring finger',
    focus: ['skirt'],
    instruction: 'Curl your ring finger, then straighten it to flare the ghera skirt.',
    teach: 'Teach the ring finger: it works the pink skirt string. Curl it, then straighten it, and the ghera skirt flares like a dancer’s. Ask them to make the skirt flare.',
    hint: 'Tip: the ring finger likes to move with the middle one, so curl both, then straighten the ring finger.',
    detector: () => cycle('skirt', 1),
  },
  {
    id: 'perform',
    title: 'Your first move',
    finger: 'Whole hand',
    focus: [],
    instruction: 'All together now: open your hand and wave hello to the audience!',
    teach: 'Tell them all the strings are learnt. For their first real move, ask them to open a hand and wave hello to the audience.',
    hint: 'Tip: an open hand, swung left and right two or three times.',
    detector: waveHello,
  },
];

export const LESSON_PREFIX = '[LESSON]';

export function stepNote(index: number, praisePrevious: boolean): string {
  const step = LESSON_STEPS[index];
  const praise = praisePrevious ? 'The student just did the previous step well; praise them in a few words. ' : '';
  return `${LESSON_PREFIX} Step ${index + 1} of ${LESSON_STEPS.length}: ${step.title}. ${praise}${step.teach} Use at most two short sentences.`;
}

export function hintNote(index: number): string {
  return `${LESSON_PREFIX} The student is still working on "${LESSON_STEPS[index].title}". ${LESSON_STEPS[index].hint} One sentence only.`;
}

export const GRADUATION_NOTE = `${LESSON_PREFIX} The student has learnt every string and waved to the audience. Congratulate them warmly in one sentence, then tell them they can keep playing the puppets with their hands, or press a button below the stage to watch the troupe perform: a ghoomar dance, a royal greeting, or a tiny story. Two short sentences in total.`;

export const SKIP_NOTE = `${LESSON_PREFIX} The student skipped the lesson. Say that is fine in a few words, then tell them they can play the puppets with their hands, or press a button below the stage to watch a ghoomar dance, a royal greeting, or a tiny story. Two short sentences in total.`;
