import type { CSSProperties, ReactNode } from 'react';
import { cn } from '@/lib/utils';

type Tone = 'plum' | 'dusk' | 'cream' | 'sindoor';

// Face / backing-sheet colours per tone. The backing sheet sits offset underneath
// the face so every panel reads as two layers of cut paper.
const TONES: Record<Tone, { face: string; back: string }> = {
  plum: { face: 'var(--plum)', back: 'var(--plum-deep)' },
  dusk: { face: 'var(--dusk)', back: 'var(--dusk-deep)' },
  cream: { face: 'var(--cream)', back: '#b98a4e' },
  sindoor: { face: 'var(--sindoor)', back: 'var(--sindoor-deep)' },
};

export function PaperPanel({
  tone = 'plum',
  radius = 20,
  className,
  faceClassName,
  children,
}: {
  tone?: Tone;
  radius?: number;
  className?: string;
  faceClassName?: string;
  children: ReactNode;
}) {
  const style = {
    '--panel-face': TONES[tone].face,
    '--panel-back': TONES[tone].back,
    '--paper-radius': `${radius}px`,
  } as CSSProperties;

  return (
    <div className={cn('paper-panel', className)} style={style}>
      <div aria-hidden className="paper-panel__back" />
      <div className={cn('paper-panel__face paper-grain', faceClassName)}>
        {children}
      </div>
    </div>
  );
}

/**
 * Shared SVG filters, rendered once per page.
 * - `paper-edge` roughens a shape's outline so it looks hand-cut, then drops a shadow.
 * - `paper-lift` is the shadow alone, for shapes whose edges must stay crisp (faces).
 */
export function PaperDefs() {
  return (
    <svg aria-hidden width="0" height="0" className="absolute">
      <defs>
        <filter id="paper-edge" x="-5%" y="-5%" width="110%" height="115%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.04"
            numOctaves="2"
            seed="7"
            result="noise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale="5"
            xChannelSelector="R"
            yChannelSelector="G"
            result="cut"
          />
          <feDropShadow
            in="cut"
            dx="0"
            dy="4"
            stdDeviation="3"
            floodColor="#1a0408"
            floodOpacity="0.55"
          />
        </filter>
        <filter id="paper-lift" x="-10%" y="-10%" width="120%" height="125%">
          <feDropShadow
            dx="0"
            dy="5"
            stdDeviation="3.5"
            floodColor="#1a0408"
            floodOpacity="0.5"
          />
        </filter>
        <pattern
          id="bandhani"
          width="14"
          height="14"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="3.5" cy="3.5" r="1.6" fill="#f6e7c8" opacity="0.85" />
          <circle cx="10.5" cy="10.5" r="1.6" fill="#f2a900" opacity="0.85" />
        </pattern>
        <pattern
          id="leheriya"
          width="18"
          height="18"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-35)"
        >
          <rect width="18" height="18" fill="#d6336c" />
          <rect width="18" height="5" fill="#f2a900" />
          <rect y="9" width="18" height="3" fill="#0f7c7a" />
        </pattern>
        <pattern
          id="curtain-folds"
          width="44"
          height="10"
          patternUnits="userSpaceOnUse"
        >
          <rect width="44" height="10" fill="#a51e2a" />
          <rect x="0" width="10" height="10" fill="#7d1520" />
          <rect x="22" width="6" height="10" fill="#c7333a" />
        </pattern>
      </defs>
    </svg>
  );
}
