// Page-level paper ornaments: the brand mark and title flourishes.

/** Two little kathputli heads used as the site logo. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 56" className={className} aria-hidden>
      <g filter="url(#paper-lift)">
        <g transform="translate(20 30)">
          <ellipse cx={0} cy={6} rx={12} ry={14} fill="#ebb487" />
          <path d="M-14 0 q-2 -18 14 -20 q16 2 14 20 q-14 -5 -28 0z" fill="#d93a26" />
          <path d="M-12 -6 q12 -6 24 0" stroke="#f2a900" strokeWidth={3} fill="none" />
          <circle cx={-5} cy={4} r={2} fill="#2a1208" />
          <circle cx={5} cy={4} r={2} fill="#2a1208" />
          <path d="M-8 13 q8 -4 16 0" stroke="#2a1208" strokeWidth={2.5} fill="none" />
        </g>
        <g transform="translate(44 32)">
          <path d="M-15 8 q-2 -28 15 -28 q17 0 15 28 q-3 -14 -15 -16 q-12 2 -15 16z" fill="#e2552b" />
          <ellipse cx={0} cy={6} rx={11} ry={13} fill="#ebb487" />
          <circle cx={-4} cy={4} r={2} fill="#2a1208" />
          <circle cx={4} cy={4} r={2} fill="#2a1208" />
          <circle cx={0} cy={-3} r={1.6} fill="#c1272d" />
          <path d="M-3 12 q3 2 6 0" stroke="#c1272d" strokeWidth={2} fill="none" />
        </g>
      </g>
    </svg>
  );
}

/** Paisley-arrow flourish flanking the page title. */
export function Flourish({ className, flip }: { className?: string; flip?: boolean }) {
  return (
    <svg
      viewBox="0 0 90 30"
      className={className}
      style={flip ? { transform: 'scaleX(-1)' } : undefined}
      aria-hidden
    >
      <g fill="none" stroke="#f2a900" strokeWidth={2.5} strokeLinecap="round">
        <path d="M4 15 H70" />
        <path d="M70 15 q10 -12 18 0 q-8 12 -18 0z" fill="#f2a900" />
        <path d="M14 15 q8 -12 18 -6 M14 15 q8 12 18 6" />
        <path d="M34 15 q8 -10 16 -5 M34 15 q8 10 16 5" />
      </g>
    </svg>
  );
}
