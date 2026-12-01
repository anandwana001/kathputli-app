import { handSize, palmCenter, type Vec } from './geometry';
import type { Slot } from './mapping';
import { STRING_COLOR, type StringPart, type StringPulls } from './strings';

const CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [0, 17], [17, 18], [18, 19], [19, 20],
];
const FINGERTIPS = [4, 8, 12, 16, 20];

// Each hand is tinted like the puppet it drives.
const SLOT_COLORS = ['#f2a900', '#ff6fa5'] as const;
const SLOT_NAMES = ['Raja', 'Rani'] as const;
export type OverlayHand = {
  slot: Slot;
  points: Vec[];
  pulls: StringPulls;
  leftArmFinger: 'index' | 'pinky';
};

/** Which string each fingertip works (thumb, index, middle, ring, pinky). */
function fingerParts(leftArmFinger: 'index' | 'pinky'): StringPart[] {
  return [
    'head',
    leftArmFinger === 'index' ? 'leftArm' : 'rightArm',
    'body',
    'skirt',
    leftArmFinger === 'index' ? 'rightArm' : 'leftArm',
  ];
}

// Quadratic Bézier point, for the beads of light running up the strings.
function bezier(a: Vec, c: Vec, b: Vec, u: number): Vec {
  const v = 1 - u;
  return { x: v * v * a.x + 2 * v * u * c.x + u * u * b.x, y: v * v * a.y + 2 * v * u * c.y + u * u * b.y };
}

/**
 * Animated self-view overlay that makes the puppeteer's hand feel "held":
 * a thread rises from every fingertip, coloured like the puppet string it works on
 * stage and thicker/brighter the harder it is pulled; beads of light climb the threads,
 * the skeleton shimmers, fingertips pulse, and a mandala turns at the palm.
 * Points are already mirrored. `alpha` fades the overlay out when tracking is lost.
 */
export function drawHandOverlay(
  canvas: HTMLCanvasElement,
  hands: OverlayHand[],
  tMs: number,
  alpha: number,
  focus: StringPart[] = [],
) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  if (alpha <= 0) return;

  const t = tMs / 1000;
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const { slot, points, pulls, leftArmFinger } of hands) {
    const parts = fingerParts(leftArmFinger);
    const pts = points.map((p) => ({ x: p.x * w, y: p.y * h }));
    const color = SLOT_COLORS[slot];
    const palm = palmCenter(points);
    const pc = { x: palm.x * w, y: palm.y * h };
    const size = handSize(points) * Math.min(w, h);

    // 1. One thread per fingertip, coloured like the stage string it pulls.
    FINGERTIPS.forEach((tip, i) => {
      const part = parts[i];
      const pull = pulls[part];
      const threadColor = STRING_COLOR[part];
      const a = pts[tip];
      // A pulled thread runs taut; a slack one sags and sways more.
      const sway = 4 + (1 - pull) * 10;
      const top = { x: pc.x + (a.x - pc.x) * 1.6 + Math.sin(t * 1.3 + i) * 5, y: -4 };
      const ctrl = { x: (a.x + top.x) / 2 + Math.sin(t * 2.2 + i * 1.7) * sway, y: a.y * 0.5 };
      ctx.save();
      ctx.shadowColor = threadColor;
      ctx.shadowBlur = 6 + pull * 10;
      ctx.strokeStyle = threadColor;
      const dimmed = focus.length > 0 && !focus.includes(part);
      ctx.globalAlpha = alpha * (dimmed ? 0.2 : 0.45 + pull * 0.55);
      if (focus.includes(part)) ctx.shadowBlur += 10 + 6 * Math.sin(t * 5);
      ctx.lineWidth = 1 + pull * 2.2;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(ctrl.x, ctrl.y, top.x, top.y);
      ctx.stroke();
      // Two beads of light travel up each string.
      for (const offset of [0, 0.5]) {
        const u = (t * (0.3 + pull * 0.5) + i * 0.17 + offset) % 1;
        const b = bezier(a, ctrl, top, u);
        ctx.fillStyle = '#fffaf0';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(b.x, b.y, (1.6 + pull * 1.6) * (1 - u * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });

    // 2. Rotating mandala halo around the palm.
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha * 0.75;
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 7]);
    ctx.lineDashOffset = -t * 30;
    ctx.beginPath();
    ctx.arc(pc.x, pc.y, size * 0.75, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([10, 6]);
    ctx.lineDashOffset = t * 22;
    ctx.beginPath();
    ctx.arc(pc.x, pc.y, size * 0.55, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 3. Skeleton: soft glow underlay plus marching light along the bones.
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.strokeStyle = 'rgba(255, 250, 240, 0.45)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (const [a, b] of CONNECTIONS) {
      ctx.moveTo(pts[a].x, pts[a].y);
      ctx.lineTo(pts[b].x, pts[b].y);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.lineDashOffset = -t * 40;
    ctx.stroke();
    ctx.restore();

    // 4. Joints, with pulsing rings on the fingertips.
    ctx.fillStyle = '#fffaf0';
    for (const p of pts) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    FINGERTIPS.forEach((tip, i) => {
      const p = pts[tip];
      const tipColor = STRING_COLOR[parts[i]];
      const pulse = (t * 1.6 + i * 0.2) % 1;
      ctx.save();
      ctx.strokeStyle = tipColor;
      ctx.globalAlpha = alpha * (1 - pulse);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4 + pulse * 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = tipColor;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.6, 0, Math.PI * 2);
      ctx.fill();
    });

    // 5. Name tag: which puppet this hand is working.
    const tag = SLOT_NAMES[slot];
    ctx.font = '600 12px system-ui, sans-serif';
    const tw = ctx.measureText(tag).width + 14;
    const tx = Math.min(Math.max(pts[0].x - tw / 2, 2), w - tw - 2);
    const ty = Math.min(pts[0].y + 10, h - 22);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(tx, ty, tw, 19, 9.5);
    ctx.fill();
    ctx.fillStyle = '#2a1208';
    ctx.fillText(tag, tx + 7, ty + 14);
  }
  ctx.globalAlpha = 1;
}
