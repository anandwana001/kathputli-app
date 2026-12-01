// A paper-cut toran (bandhanwar) strung above the stage: marigold strands, mango
// leaves and little brass bells with mirror-work, guarded by two painted elephants.
// Purely decorative; everything sways gently.

type Charm = 'marigold' | 'leaf' | 'bell';
const PATTERN: Charm[] = ['marigold', 'leaf', 'bell', 'leaf'];
// Enough charms for the widest screens; the row clips whatever does not fit.
const CHARMS = 40;

function CharmShape({ kind }: { kind: Charm }) {
  switch (kind) {
    case 'marigold':
      return (
        <g>
          <path d="M15 0 V8" stroke="#f2a900" strokeWidth={1.5} />
          {[14, 25, 36].map((y, i) => (
            <g key={y}>
              <circle cx={15} cy={y} r={6.5} fill={i % 2 ? '#f28c00' : '#f2a900'} />
              <circle cx={15} cy={y} r={6.5} fill="none" stroke="#c45f00" strokeWidth={1} strokeDasharray="2 2" />
              <circle cx={15} cy={y} r={1.8} fill="#8e3b00" />
            </g>
          ))}
          <path d="M15 43 v6" stroke="#c1272d" strokeWidth={2} />
          <circle cx={15} cy={51} r={2.4} fill="#c1272d" />
        </g>
      );
    case 'leaf':
      return (
        <g>
          <path d="M15 0 V6" stroke="#f2a900" strokeWidth={1.5} />
          <path d="M15 6 C24 16 22 30 15 42 C8 30 6 16 15 6 Z" fill="#3f8f3a" />
          <path d="M15 8 V40" stroke="#2a6527" strokeWidth={1.2} />
        </g>
      );
    case 'bell':
      return (
        <g>
          <path d="M15 0 V14" stroke="#f2a900" strokeWidth={1.5} />
          <circle cx={15} cy={17} r={4.5} fill="#e8f1f5" stroke="#0f7c7a" strokeWidth={1.5} />
          <path d="M9 34 Q9 24 15 23 Q21 24 21 34 Z" fill="#d9a521" stroke="#8a6214" strokeWidth={1} />
          <rect x={8} y={33} width={14} height={3} rx={1.5} fill="#b9861a" />
          <circle cx={15} cy={38.5} r={2} fill="#8a6214" />
        </g>
      );
  }
}

/** Painted festival elephant with a mirror-work blanket, facing `dir`. */
function Elephant({ dir }: { dir: 'left' | 'right' }) {
  return (
    <svg
      viewBox="0 0 110 80"
      className="h-full w-auto"
      style={dir === 'left' ? { transform: 'scaleX(-1)' } : undefined}
      aria-hidden
    >
      <g filter="url(#paper-lift)">
        {/* Body, legs, head and raised trunk (faces right). */}
        <path
          d="M14 52 Q10 26 36 22 Q58 18 72 26 Q86 18 96 30 Q102 40 98 52 Q104 58 106 46 Q110 40 104 36 L108 34 Q114 46 104 60 Q96 64 92 56 L90 74 H80 L78 58 H40 L38 74 H28 L26 58 Q16 60 14 52 Z"
          fill="#8b8f9c"
        />
        <path d="M88 32 Q92 40 86 46" fill="none" stroke="#5f6370" strokeWidth={2} />
        <circle cx={90} cy={34} r={2} fill="#2a1208" />
        {/* Tusk */}
        <path d="M96 48 Q104 52 106 50" fill="none" stroke="#fffaf0" strokeWidth={2.5} strokeLinecap="round" />
        {/* Forehead paint */}
        <path d="M92 26 q4 4 0 8 q-4 -4 0 -8z" fill="#c1272d" />
        {/* Mirror-work jhool (blanket) */}
        <path d="M30 24 Q52 18 70 26 L66 54 H34 Z" fill="#c1272d" />
        <path d="M34 54 H66" stroke="#f2a900" strokeWidth={4} />
        <path d="M32 30 Q52 24 68 31" fill="none" stroke="#0f7c7a" strokeWidth={3} />
        {[40, 50, 60].map((x) => (
          <circle key={x} cx={x} cy={42} r={3} fill="#e8f1f5" stroke="#f2a900" strokeWidth={1} />
        ))}
        {/* Tassels */}
        {[36, 46, 56, 64].map((x) => (
          <path key={x} d={`M${x} 54 v6`} stroke="#f2a900" strokeWidth={2} />
        ))}
        {/* Howdah canopy */}
        <path d="M38 22 Q50 6 62 22 Z" fill="#f2a900" />
        <path d="M50 6 v-5" stroke="#f2a900" strokeWidth={2} />
      </g>
    </svg>
  );
}

export function Toran() {
  return (
    <div className="relative flex h-full w-full items-start gap-2" aria-hidden>
      <div className="h-full shrink-0 py-1">
        <Elephant dir="right" />
      </div>
      <div className="relative h-full min-w-0 flex-1 overflow-hidden">
        {/* Twisted red-and-gold cord. */}
        <div className="absolute inset-x-0 top-1 h-[5px] rounded-full bg-sindoor shadow-[0_2px_0_rgba(20,3,8,0.5)]" />
        <div
          className="absolute inset-x-0 top-[2px] h-[3px]"
          style={{ background: 'repeating-linear-gradient(90deg, #f2a900 0 6px, transparent 6px 12px)' }}
        />
        <div className="relative flex h-full justify-between gap-1 pt-1.5">
          {Array.from({ length: CHARMS }, (_, i) => {
            const kind = PATTERN[i % PATTERN.length];
            return (
              <svg
                key={i}
                viewBox="0 0 30 56"
                className="kp-swing h-full w-auto shrink-0"
                style={{ animationDelay: `${(i % 7) * -0.45}s`, animationDuration: `${3.2 + (i % 5) * 0.35}s` }}
              >
                <g filter="url(#paper-lift)">
                  <CharmShape kind={kind} />
                </g>
              </svg>
            );
          })}
        </div>
      </div>
      <div className="h-full shrink-0 py-1">
        <Elephant dir="left" />
      </div>
    </div>
  );
}
