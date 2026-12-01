// The string rig: one thread per finger, each tied to one part of the puppet, the way
// a kathputli puppeteer's fingers each work one string on the takla (control bar).
// This table is the single source of truth for the hand mapping, the stage strings,
// the self-view overlay and the on-screen string guide.

export type StringPart = 'head' | 'leftArm' | 'body' | 'skirt' | 'rightArm';

export type StringSpec = {
  part: StringPart;
  /** Who pulls it. Index and pinky drive whichever arm is on their side of the screen. */
  finger: string;
  label: string;
  effect: string;
  color: string;
  /** Anchor along the takla, in stage units from its centre. */
  taklaX: number;
};

export const STRINGS: StringSpec[] = [
  { part: 'leftArm', finger: 'Index / pinky', label: 'Left arm', effect: 'raises the arm', color: '#2ec4b6', taklaX: -62 },
  { part: 'body', finger: 'Middle', label: 'Body', effect: 'curl to bow', color: '#f6e7c8', taklaX: -22 },
  { part: 'head', finger: 'Thumb', label: 'Head', effect: 'tuck to nod down', color: '#f2a900', taklaX: 0 },
  { part: 'skirt', finger: 'Ring', label: 'Ghera skirt', effect: 'flares the skirt', color: '#ff6fa5', taklaX: 22 },
  { part: 'rightArm', finger: 'Pinky / index', label: 'Right arm', effect: 'raises the arm', color: '#8fa8ff', taklaX: 62 },
];

export const STRING_COLOR: Record<StringPart, string> = Object.fromEntries(
  STRINGS.map((s) => [s.part, s.color]),
) as Record<StringPart, string>;

/** Pull on each string, 0 (slack) .. 1 (fully pulled). */
export type StringPulls = Record<StringPart, number>;
