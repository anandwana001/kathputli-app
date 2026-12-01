import { memo } from 'react';
import { STRINGS, type StringPart } from '@/lib/hands/strings';
import {
  RIG,
  WAIST_Y,
  bodyPoint,
  bowTransform,
  handPoints,
  headTopPoint,
  headTransform,
  skirtPoint,
  taklaPoint,
  taklaPose,
  type Point,
  type PuppetPose,
} from '@/lib/show/puppet-pose';

export type PuppetKind = 'raja' | 'rani';

type Palette = {
  dress: string;
  dressDark: string;
  trim: string;
  sleeve: string;
  skirtFill: string;
};

const PALETTES: Record<PuppetKind, Palette> = {
  raja: {
    dress: '#c1272d',
    dressDark: '#8e1a24',
    trim: '#f2a900',
    sleeve: '#d23a2f',
    skirtFill: 'url(#bandhani)',
  },
  rani: {
    dress: '#d6336c',
    dressDark: '#9c1f4d',
    trim: '#f2a900',
    sleeve: '#e04f7e',
    skirtFill: 'url(#leheriya)',
  },
};

const SKIN = '#ebb487';
const SKIN_SHADE = '#c98a5e';
const INK = '#2a1208';

function Arm({
  side,
  upper,
  fore,
  palette,
  bangles,
}: {
  side: 'left' | 'right';
  upper: number;
  fore: number;
  palette: Palette;
  bangles: boolean;
}) {
  const dir = side === 'left' ? 1 : -1;
  const sx = side === 'left' ? -RIG.shoulderX : RIG.shoulderX;
  return (
    <g transform={`translate(${sx} ${RIG.shoulderY}) rotate(${dir * upper})`}>
      <rect x={-8} y={-4} width={16} height={RIG.upperArm + 6} rx={8} fill={palette.sleeve} />
      <rect x={-8} y={RIG.upperArm - 8} width={16} height={5} fill={palette.trim} />
      <g transform={`translate(0 ${RIG.upperArm}) rotate(${dir * fore})`}>
        <rect x={-6} y={-2} width={12} height={RIG.foreArm} rx={6} fill={SKIN} />
        {bangles && (
          <g fill="none" strokeWidth={2.4}>
            <path d="M-6 30 h12" stroke="#f2a900" />
            <path d="M-6 34 h12" stroke="#c1272d" />
            <path d="M-6 38 h12" stroke="#f2a900" />
          </g>
        )}
        <ellipse cx={0} cy={RIG.foreArm + 3} rx={8} ry={9.5} fill={SKIN} stroke={SKIN_SHADE} strokeWidth={1} />
        <path d={`M-3 ${RIG.foreArm + 6} v6 M1 ${RIG.foreArm + 7} v6`} stroke={SKIN_SHADE} strokeWidth={1.2} />
      </g>
    </g>
  );
}

function Face({ kind }: { kind: PuppetKind }) {
  return (
    <g>
      <rect x={-7} y={-12} width={14} height={16} fill={SKIN_SHADE} />
      <ellipse cx={0} cy={-42} rx={27} ry={33} fill={SKIN} stroke={SKIN_SHADE} strokeWidth={1.5} />
      {/* Kathputli eyes: big almond shapes with heavy kohl. */}
      {[-1, 1].map((s) => (
        <g key={s} transform={`translate(${s * 11} -45)`}>
          <path d="M-10 0 q10 -9 20 0 q-10 7 -20 0z" fill="#fffaf0" stroke={INK} strokeWidth={2.4} />
          <circle cx={s * 1.5} cy={0} r={3.6} fill={INK} />
          <circle cx={s * 1.5 + 1} cy={-1} r={1} fill="#fff" />
          <path d={`M${-11} -9 q11 -8 22 ${s * 1}`} fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" />
        </g>
      ))}
      <path d="M0 -42 q5 10 -1 15" fill="none" stroke={SKIN_SHADE} strokeWidth={2} strokeLinecap="round" />
      <circle cx={-17} cy={-28} r={6} fill="#e06a6a" opacity={0.45} />
      <circle cx={17} cy={-28} r={6} fill="#e06a6a" opacity={0.45} />
      {kind === 'raja' ? (
        <>
          <path d="M-3 -60 v-12" stroke="#c1272d" strokeWidth={3.5} strokeLinecap="round" />
          <path d="M-6 -18 q6 5 12 0" fill="none" stroke="#a3262a" strokeWidth={2.4} strokeLinecap="round" />
          {/* Curled Rajput moustache. */}
          {[-1, 1].map((s) => (
            <path
              key={s}
              transform={`scale(${s} 1)`}
              d="M1 -24 q-12 -7 -24 -1 q-7 3 -9 -5 q-1 9 8 10 q13 1 25 -2z"
              fill={INK}
            />
          ))}
        </>
      ) : (
        <>
          <circle cx={0} cy={-63} r={3.2} fill="#c1272d" />
          <path d="M-5 -19 q5 -3 10 0 q-5 5 -10 0z" fill="#c1272d" />
          <circle cx={7} cy={-30} r={6} fill="none" stroke="#f2a900" strokeWidth={1.8} />
          <circle cx={-28} cy={-34} r={4} fill="#f2a900" />
          <circle cx={28} cy={-34} r={4} fill="#f2a900" />
        </>
      )}
    </g>
  );
}

function Headwear({ kind }: { kind: PuppetKind }) {
  if (kind === 'raja') {
    return (
      <g>
        {/* Safa: stacked bands of saffron and red, a tail, and a jewelled kalgi. */}
        <path d="M30 -58 q22 4 18 40 q-6 -16 -16 -22z" fill="#e2552b" />
        <path d="M-33 -54 q-6 -40 33 -46 q39 6 33 46 q-33 -10 -66 0z" fill="#d93a26" />
        <path d="M-31 -66 q31 -12 62 0" fill="none" stroke="#f2a900" strokeWidth={5} />
        <path d="M-27 -80 q27 -12 54 0" fill="none" stroke="#f6e7c8" strokeWidth={4} />
        <path d="M-17 -92 q17 -8 34 0" fill="none" stroke="#f2a900" strokeWidth={4} />
        <path d="M6 -98 q6 -22 18 -26 q-4 14 -10 26z" fill="#0f7c7a" />
        <circle cx={6} cy={-96} r={5} fill="#f2a900" stroke="#c1272d" strokeWidth={2} />
      </g>
    );
  }
  return (
    <g>
      <path d="M-28 -50 q-2 -36 28 -40 q30 4 28 40 q-6 -20 -28 -24 q-22 4 -28 24z" fill={INK} />
      {/* Odhni edge framing the face; the rest of the veil hangs behind the body. */}
      <path d="M-36 -40 q-4 -58 36 -62 q40 4 36 62 q-4 -40 -36 -46 q-32 6 -36 46z" fill="#e2552b" />
      <path d="M-36 -40 q-4 -58 36 -62 q40 4 36 62" fill="none" stroke="#f2a900" strokeWidth={4} />
      <path d="M0 -84 v18" stroke="#f2a900" strokeWidth={2} />
      <circle cx={0} cy={-64} r={4} fill="#f2a900" />
    </g>
  );
}

function PuppetBody({ kind, pose }: { kind: PuppetKind; pose: PuppetPose }) {
  const p = PALETTES[kind];
  return (
    <g filter="url(#paper-lift)">
      {kind === 'rani' && <path d="M-36 -50 Q-62 60 -76 160 Q0 178 76 160 Q62 60 36 -50 Z" fill="#c4462a" />}

      {/* Ghera skirt swings from the waist and flares out when its string is pulled. */}
      <g
        transform={`rotate(${pose.skirt} 0 ${WAIST_Y}) translate(0 ${WAIST_Y}) scale(${1 + 0.22 * pose.flare} ${1 - 0.06 * pose.flare}) translate(0 ${-WAIST_Y})`}
      >
        <path d="M-30 76 q-58 70 -80 152 q80 24 160 0 q-22 -82 -80 -152z" fill={p.dress} />
        <path d="M-30 76 q-58 70 -80 152 q80 24 160 0 q-22 -82 -80 -152z" fill={p.skirtFill} opacity={0.55} />
        <g stroke={p.dressDark} strokeWidth={2} opacity={0.7}>
          <path d="M-14 82 L-50 222" />
          <path d="M0 82 L0 228" />
          <path d="M14 82 L50 222" />
        </g>
        <path d="M-110 228 q110 26 220 0" fill="none" stroke={p.trim} strokeWidth={9} />
        <path d="M-108 228 q108 26 216 0" fill="none" stroke={p.dressDark} strokeWidth={2} strokeDasharray="2 6" />
      </g>

      {/* Upper body folds toward the waist when the body string goes slack (a bow). */}
      <g transform={bowTransform(pose.bow)}>
        {/* Angarkha / choli torso. */}
        <path d="M-30 2 q-8 40 -4 78 h68 q4 -38 -4 -78 q-30 -9 -60 0z" fill={p.dress} />
        <path d="M-18 2 L0 34 L18 2" fill="none" stroke={p.trim} strokeWidth={4} />
        <rect x={-34} y={66} width={68} height={12} rx={3} fill={p.trim} />
        <path d="M-34 72 h68" stroke={p.dressDark} strokeWidth={2} strokeDasharray="3 4" />
        {kind === 'raja' ? (
          <path
            d="M-16 6 q16 28 32 0"
            fill="none"
            stroke="#fffaf0"
            strokeWidth={3}
            strokeDasharray="0.1 6"
            strokeLinecap="round"
          />
        ) : (
          <path d="M-16 6 q16 22 32 0" fill="none" stroke="#f2a900" strokeWidth={4} />
        )}

        <Arm side="left" upper={pose.lArm} fore={pose.lFore} palette={p} bangles={kind === 'rani'} />
        <Arm side="right" upper={pose.rArm} fore={pose.rFore} palette={p} bangles={kind === 'rani'} />

        <g transform={headTransform(pose.head, pose.headDroop)}>
          {kind === 'rani' && <Headwear kind={kind} />}
          <Face kind={kind} />
          {kind === 'raja' && <Headwear kind={kind} />}
        </g>
      </g>
    </g>
  );
}

const PULL_KEY: Record<StringPart, keyof PuppetPose> = {
  head: 'pullHead',
  leftArm: 'pullLeft',
  body: 'pullBody',
  skirt: 'pullSkirt',
  rightArm: 'pullRight',
};

/**
 * Five colour-coded strings from the takla to head, arms, body and skirt, matching the
 * threads drawn on the puppeteer's fingers. A string glows brighter and thicker the
 * harder its finger pulls.
 */
function Strings({ pose, focus }: { pose: PuppetPose; focus: StringPart[] }) {
  const hands = handPoints(pose);
  const ends: Record<StringPart, Point> = {
    head: headTopPoint(pose),
    leftArm: hands.left,
    body: bodyPoint(pose),
    skirt: skirtPoint(pose),
    rightArm: hands.right,
  };
  return (
    <g fill="none" strokeLinecap="round">
      {STRINGS.map((s) => {
        const pull = Math.max(0, Math.min(1, pose[PULL_KEY[s.part]]));
        const from = taklaPoint(pose, s.taklaX);
        const to = ends[s.part];
        // While the Guru teaches a string, it glows and the others fade back.
        const focused = focus.includes(s.part);
        const dimmed = focus.length > 0 && !focused;
        return (
          <path
            key={s.part}
            d={`M${from.x} ${from.y} L${to.x} ${to.y}`}
            stroke={s.color}
            strokeWidth={0.9 + pull * 1.6 + (focused ? 1.8 : 0)}
            strokeOpacity={dimmed ? 0.15 : 0.35 + pull * 0.6}
            className={focused ? 'kp-glow' : undefined}
            style={focused ? { filter: `drop-shadow(0 0 4px ${s.color})` } : undefined}
          />
        );
      })}
    </g>
  );
}

/** The wooden takla (control bar) the puppeteer's palm holds. */
function Takla({ pose }: { pose: PuppetPose }) {
  const t = taklaPose(pose);
  return (
    <g transform={`translate(${t.x} ${t.y}) rotate(${t.angle})`} filter="url(#paper-lift)">
      <rect x={-72} y={-5} width={144} height={10} rx={4} fill="#7a4a22" stroke="#4a2a12" strokeWidth={1.5} />
      <rect x={-6} y={-16} width={12} height={32} rx={3} fill="#8c5a2b" stroke="#4a2a12" strokeWidth={1.5} />
      {STRINGS.map((s) => (
        <circle key={s.part} cx={s.taklaX} cy={4} r={3} fill={s.color} stroke="#4a2a12" strokeWidth={1} />
      ))}
    </g>
  );
}

const NO_FOCUS: StringPart[] = [];

export const Puppet = memo(function Puppet({
  kind,
  pose,
  focus = NO_FOCUS,
}: {
  kind: PuppetKind;
  pose: PuppetPose;
  focus?: StringPart[];
}) {
  return (
    <g>
      <Strings pose={pose} focus={focus} />
      <g transform={`translate(${pose.x} ${RIG.neckY + pose.bob}) rotate(${pose.tilt})`}>
        <PuppetBody kind={kind} pose={pose} />
      </g>
      <Takla pose={pose} />
    </g>
  );
});
