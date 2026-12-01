import type { GestureEvent } from '@/lib/hands/gestures';
import type { PuppetActionKind } from './bus';

const NAMES = ['Raja', 'Rani'] as const;

type Cue = {
  /** Stage toast. */
  label: string;
  emoji: string;
  /** Moves to play: one per puppet slot it applies to. */
  actions: { slot: 0 | 1; kind: PuppetActionKind }[];
  /** Note for the Guru. The prompt tells it never to read [GESTURE] lines aloud. */
  note: string;
};

/** What each recognised gesture means on stage and in the story. */
export function cueFor(event: GestureEvent): Cue {
  const slot = event.slot ?? 0;
  const who = NAMES[slot];
  switch (event.kind) {
    case 'namaste':
      return {
        label: 'Namaste',
        emoji: '🙏',
        actions: [
          { slot: 0, kind: 'bow' },
          { slot: 1, kind: 'bow' },
        ],
        note: '[GESTURE] Both puppets bow to the audience with a namaste.',
      };
    case 'clap':
      return {
        label: 'Wah wah!',
        emoji: '👏',
        actions: [
          { slot: 0, kind: 'jump' },
          { slot: 1, kind: 'twirl' },
        ],
        note: '[GESTURE] The audience claps! The Raja leaps and the Rani spins in a ghoomar twirl.',
      };
    case 'wave':
      return {
        label: `${who} waves`,
        emoji: '👋',
        actions: [{ slot, kind: 'wave' }],
        note: `[GESTURE] The ${who} waves.`,
      };
  }
}

export const GESTURE_PREFIX = '[GESTURE]';
