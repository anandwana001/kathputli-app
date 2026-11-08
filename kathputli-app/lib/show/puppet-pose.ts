// Puppet pose model shared by the renderer and (later) the hand-tracking mapper.
// Angles are degrees. Arm angles are "raise outward" for both sides, so the
// renderer mirrors them; 0 means the arm hangs straight down.

export type PuppetPose = {
  x: number; // stage x of the neck pivot
  bob: number; // vertical offset from the resting height (positive = lower)
  tilt: number; // whole-body sway around the neck
  head: number; // head tilt relative to the body
  lArm: number;
  lFore: number;
  rArm: number;
  rFore: number;
  skirt: number; // skirt swing around the waist
  headDroop: number; // 0 = head held up, 1 = head nodded down (head string slack)
  bow: number; // 0 = standing tall, 1 = bowing forward (body string slack)
  flare: number; // 0 = ghera hanging, 1 = ghera flared out (skirt string pulled)
  // Tension on each of the five strings, 0..1, for drawing them on stage.
  pullHead: number;
  pullLeft: number;
  pullBody: number;
  pullSkirt: number;
  pullRight: number;
};

export type Point = { x: number; y: number };

// Rig geometry in puppet-local units (origin at the neck).
export const RIG = {
  neckY: 252, // stage y of the neck at rest
  shoulderX: 30,
  shoulderY: 10,
  upperArm: 46,
  foreArm: 44,
  headTop: -92,
} as const;

const rad = (deg: number) => (deg * Math.PI) / 180;

// SVG rotate(θ) maps a downward vector (0, L) to (-L·sinθ, L·cosθ).
function down(len: number, deg: number): Point {
  return { x: -len * Math.sin(rad(deg)), y: len * Math.cos(rad(deg)) };
}

function rotate(p: Point, deg: number): Point {
  const c = Math.cos(rad(deg));
  const s = Math.sin(rad(deg));
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c };
}

// Waist height in puppet-local units: a bow folds everything above it toward it.
export const WAIST_Y = 78;
const BOW_SQUASH = 0.14;
const BOW_DROP = 16;
const DROOP_SQUASH = 0.14;
const DROOP_DROP = 6;

/** Where an upper-body point ends up when the puppet bows forward. */
function bowed(p: Point, bow: number): Point {
  if (p.y >= WAIST_Y) return p;
  return { x: p.x, y: WAIST_Y + (p.y - WAIST_Y) * (1 - BOW_SQUASH * bow) + BOW_DROP * bow };
}

/** SVG transform for the upper body (torso, arms, head) during a bow. */
export function bowTransform(bow: number): string {
  return `translate(0 ${WAIST_Y + BOW_DROP * bow}) scale(1 ${1 - BOW_SQUASH * bow}) translate(0 ${-WAIST_Y})`;
}

/** SVG transform for the head: tilt, plus a nod toward the neck when its string is slack. */
export function headTransform(head: number, droop: number): string {
  return `translate(0 ${DROOP_DROP * droop}) rotate(${head}) scale(1 ${1 - DROOP_SQUASH * droop})`;
}

function toStage(pose: PuppetPose, local: Point): Point {
  const r = rotate(local, pose.tilt);
  return { x: pose.x + r.x, y: RIG.neckY + pose.bob + r.y };
}

// Hand positions in stage coordinates, used to attach the strings.
export function handPoints(pose: PuppetPose): { left: Point; right: Point } {
  const left = (() => {
    const a = down(RIG.upperArm, pose.lArm);
    const b = down(RIG.foreArm + 4, pose.lArm + pose.lFore);
    return { x: -RIG.shoulderX + a.x + b.x, y: RIG.shoulderY + a.y + b.y };
  })();
  const right = (() => {
    const a = down(RIG.upperArm, -pose.rArm);
    const b = down(RIG.foreArm + 4, -pose.rArm - pose.rFore);
    return { x: RIG.shoulderX + a.x + b.x, y: RIG.shoulderY + a.y + b.y };
  })();
  return {
    left: toStage(pose, bowed(left, pose.bow)),
    right: toStage(pose, bowed(right, pose.bow)),
  };
}

export function headTopPoint(pose: PuppetPose): Point {
  const top = rotate({ x: 0, y: RIG.headTop * (1 - DROOP_SQUASH * pose.headDroop) }, pose.head);
  return toStage(pose, bowed({ x: top.x, y: top.y + DROOP_DROP * pose.headDroop }, pose.bow));
}

/** Where the body and skirt strings tie on (behind the torso and the skirt). */
export function bodyPoint(pose: PuppetPose): Point {
  return toStage(pose, bowed({ x: 0, y: 30 }, pose.bow));
}
export function skirtPoint(pose: PuppetPose): Point {
  return toStage(pose, { x: 0, y: 150 });
}

/** The takla (control bar) the strings hang from: it rides with the puppet. */
export const TAKLA_Y = 104;
export function taklaPose(pose: PuppetPose) {
  return { x: pose.x, y: TAKLA_Y + pose.bob * 0.9, angle: pose.tilt * 0.8 };
}

/** A point on the takla, `along` stage units from its centre. */
export function taklaPoint(pose: PuppetPose, along: number): Point {
  const t = taklaPose(pose);
  const r = rotate({ x: along, y: 0 }, t.angle);
  return { x: t.x + r.x, y: t.y + r.y };
}

export const REST_POSE: PuppetPose = {
  x: 0,
  bob: 0,
  tilt: 0,
  head: 0,
  lArm: 12,
  lFore: 8,
  rArm: 12,
  rFore: 8,
  skirt: 0,
  headDroop: 0,
  bow: 0,
  flare: 0.15,
  pullHead: 0.5,
  pullLeft: 0.4,
  pullBody: 0.6,
  pullSkirt: 0.3,
  pullRight: 0.4,
};
