import { memo } from 'react';
import { cn } from '@/lib/utils';

// Paper-cut silhouettes of a village audience watching the show from the front:
// two rows of turbans, odhnis and children. They sway along gently, and when
// `cheering` is on (a performance, or a clap/wave/namaste) they raise their hands and clap.

type Kind = 'pagdi' | 'odhni' | 'child' | 'topi';

// Muted festival colours so the crowd reads as a backdrop, not a distraction.
const HEADWEAR = ['#a5262c', '#c98a12', '#0f6e6c', '#8a2f6b', '#b5541c', '#3a4f9a'];

function Person({ kind, color, body }: { kind: Kind; color: string; body: string }) {
  const child = kind === 'child';
  const s = child ? 0.78 : 1;
  return (
    <svg viewBox="0 0 60 80" className="h-full w-auto shrink-0 overflow-visible" aria-hidden>
      <g transform={`translate(${30 - 30 * s} ${80 - 80 * s}) scale(${s})`}>
        {/* Clapping hands, raised only while the crowd cheers. */}
        <g className="kp-clap">
          <path d="M14 60 L10 34" stroke={body} strokeWidth={7} strokeLinecap="round" />
          <path d="M46 60 L50 34" stroke={body} strokeWidth={7} strokeLinecap="round" />
          <circle cx={10} cy={31} r={4.5} fill="#c98a5e" />
          <circle cx={50} cy={31} r={4.5} fill="#c98a5e" />
        </g>
        {/* Shoulders */}
        <path d="M6 80 Q8 52 30 50 Q52 52 54 80 Z" fill={body} />
        {kind === 'odhni' && (
          <g>
            <path d="M8 80 Q6 40 30 18 Q54 40 52 80 Z" fill={color} opacity={0.55} />
            <path d="M8 80 Q6 40 30 18 Q54 40 52 80" fill="none" stroke="#f2a900" strokeWidth={1.5} strokeDasharray="3 3" />
          </g>
        )}
        {/* Head (seen from behind) */}
        <ellipse cx={30} cy={38} rx={11} ry={12} fill="#2a1208" />
        {kind === 'pagdi' && (
          <g>
            <path d="M17 36 Q16 20 30 19 Q45 20 43 36 Q30 30 17 36 Z" fill={color} />
            <path d="M18 30 Q30 24 42 30" fill="none" stroke="#f2a900" strokeWidth={2} />
            <path d="M42 32 Q52 40 48 54" fill="none" stroke={color} strokeWidth={5} strokeLinecap="round" />
          </g>
        )}
        {kind === 'topi' && <path d="M20 31 Q30 21 40 31 Z" fill={color} />}
        {kind === 'odhni' && <path d="M17 40 Q16 20 30 18 Q44 20 43 40 Q30 32 17 40 Z" fill={color} />}
        {kind === 'child' && <circle cx={30} cy={26} r={4} fill={color} />}
      </g>
    </svg>
  );
}

const KINDS: Kind[] = ['pagdi', 'odhni', 'child', 'pagdi', 'topi', 'odhni', 'pagdi', 'child', 'odhni', 'topi'];

function Row({ count, offset, body, back }: { count: number; offset: number; body: string; back?: boolean }) {
  return (
    <div className={cn('absolute inset-x-0 flex justify-center', back ? 'bottom-[38%] h-[70%] opacity-80' : 'bottom-0 h-full')}>
      {Array.from({ length: count }, (_, i) => {
        const n = i + offset;
        return (
          <div
            key={i}
            className="kp-bob -mx-1 h-full"
            style={{ animationDelay: `${(n * 37) % 100 / -40}s`, animationDuration: `${2.2 + (n % 4) * 0.4}s` }}
          >
            <Person kind={KINDS[n % KINDS.length]} color={HEADWEAR[n % HEADWEAR.length]} body={body} />
          </div>
        );
      })}
    </div>
  );
}

export const Audience = memo(function Audience({ cheering }: { cheering: boolean }) {
  return (
    <div
      className={cn('pointer-events-none relative h-full w-full overflow-hidden', cheering && 'kp-cheer')}
      aria-hidden
    >
      <div className="absolute inset-0" style={{ filter: 'url(#paper-lift)' }}>
        <Row count={34} offset={3} body="#2e0b1f" back />
        <Row count={30} offset={0} body="#4a1430" />
      </div>
      {/* Stage-front glow so the crowd sits in the lamplight. */}
      <div className="absolute inset-x-0 top-0 h-6 bg-gradient-to-b from-marigold/10 to-transparent" />
    </div>
  );
});
