// Landmark helpers. MediaPipe landmark indices:
// 0 wrist · 1–4 thumb (4 tip) · 5–8 index (8 tip) · 9–12 middle · 13–16 ring · 17–20 pinky
// Coordinates here are already mirrored to match the selfie view (x grows to the viewer's right).

export type Vec = { x: number; y: number };

/** One tracked hand in mirrored, normalised (0..1) image space. */
export type TrackedHand = {
  points: Vec[]; // 21 landmarks
  score: number;
};

export const WRIST = 0;
export const THUMB_MCP = 2;
export const THUMB_TIP = 4;
export const INDEX_MCP = 5;
export const MIDDLE_MCP = 9;
export const PINKY_MCP = 17;

const FINGERS = [
  { pip: 6, tip: 8 }, // index
  { pip: 10, tip: 12 }, // middle
  { pip: 14, tip: 16 }, // ring
  { pip: 18, tip: 20 }, // pinky
] as const;

export const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y);

/** Hand size: wrist to middle-finger knuckle. Normalises everything else. */
export const handSize = (p: Vec[]) => Math.max(1e-4, dist(p[WRIST], p[MIDDLE_MCP]));

/** Centre of the palm (wrist + the four knuckles). */
export function palmCenter(p: Vec[]): Vec {
  const ids = [WRIST, INDEX_MCP, MIDDLE_MCP, 13, PINKY_MCP];
  return {
    x: ids.reduce((s, i) => s + p[i].x, 0) / ids.length,
    y: ids.reduce((s, i) => s + p[i].y, 0) / ids.length,
  };
}

export function isFingerExtended(p: Vec[], finger: 0 | 1 | 2 | 3): boolean {
  const { pip, tip } = FINGERS[finger];
  return dist(p[tip], p[WRIST]) > dist(p[pip], p[WRIST]) * 1.12;
}

export function extendedFingerCount(p: Vec[]): number {
  return ([0, 1, 2, 3] as const).filter((f) => isFingerExtended(p, f)).length;
}

/** Thumb sticks out away from the palm. */
export function isThumbOut(p: Vec[]): boolean {
  return dist(p[THUMB_TIP], p[PINKY_MCP]) > dist(p[THUMB_MCP], p[PINKY_MCP]) * 1.15;
}

/** Roll of the hand in degrees: 0 = fingers pointing up, positive = leaning right. */
export function handRoll(p: Vec[]): number {
  const dx = p[MIDDLE_MCP].x - p[WRIST].x;
  const dy = p[MIDDLE_MCP].y - p[WRIST].y;
  return (Math.atan2(dx, -dy) * 180) / Math.PI;
}

const FINGER_JOINTS = [
  [5, 6, 7, 8], // index
  [9, 10, 11, 12], // middle
  [13, 14, 15, 16], // ring
  [17, 18, 19, 20], // pinky
] as const;

/**
 * How straight a finger is: knuckle-to-tip distance over the length of its bones.
 * 1 = straight, ~0.4 = curled. A straight finger stays straight under 2D projection,
 * so this holds whether the finger points up, sideways or at the camera.
 */
export function fingerStraightness(p: Vec[], finger: 0 | 1 | 2 | 3): number {
  const [mcp, pip, dip, tip] = FINGER_JOINTS[finger];
  const bones = dist(p[mcp], p[pip]) + dist(p[pip], p[dip]) + dist(p[dip], p[tip]);
  return dist(p[mcp], p[tip]) / Math.max(1e-4, bones);
}

/** How far the thumb tip reaches from the index knuckle, in hand sizes (~0.3 tucked, ~1 out). */
export function thumbReach(p: Vec[]): number {
  return dist(p[THUMB_TIP], p[INDEX_MCP]) / handSize(p);
}
