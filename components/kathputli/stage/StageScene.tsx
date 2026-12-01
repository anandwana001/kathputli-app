import { memo } from 'react';

// Static and slow-moving paper layers of the puppet theatre, back to front.
// Everything is drawn in a 1000 × 560 stage coordinate space.

const CAMEL =
  'M6 22 C6 12 14 8 20 12 C24 2 34 2 38 12 C42 10 46 14 46 16 L52 6 C54 2 58 2 60 5 L62 8 L58 9 L50 22 C50 26 46 28 44 28 L44 44 L41 44 L40 30 L36 30 L35 44 L32 44 L31 30 L18 30 L17 44 L14 44 L13 30 L10 30 L9 44 L6 44 L6 30 C3 28 4 24 6 22 Z';

function Caravan({ y, scale, duration, delay, fill }: {
  y: number;
  scale: number;
  duration: number;
  delay: number;
  fill: string;
}) {
  return (
    <g
      className="kp-anim"
      style={{ animation: `kp-walk ${duration}s linear ${delay}s infinite` }}
    >
      {[0, 70, 140].map((dx) => (
        <path key={dx} d={CAMEL} fill={fill} transform={`translate(${dx * scale} ${y}) scale(${scale})`} />
      ))}
    </g>
  );
}

function Fort() {
  // Amber-fort style silhouette: curtain wall with merlons, three towers with chhatri domes.
  const merlons = Array.from({ length: 22 }, (_, i) => 320 + i * 16.5);
  const towers = [
    { x: 322, w: 44, top: 232 },
    { x: 466, w: 68, top: 206 },
    { x: 634, w: 44, top: 232 },
  ];
  return (
    <g fill="#7a2a22" filter="url(#paper-edge)">
      <rect x={320} y={268} width={360} height={90} />
      {merlons.map((x) => (
        <rect key={x} x={x} y={258} width={9} height={12} />
      ))}
      {towers.map((t) => (
        <g key={t.x}>
          <rect x={t.x} y={t.top} width={t.w} height={358 - t.top} />
          <path d={`M${t.x - 4} ${t.top} q${t.w / 2 + 4} -${t.w * 0.5} ${t.w + 8} 0z`} />
          <rect x={t.x + t.w / 2 - 1.5} y={t.top - t.w * 0.25 - 10} width={3} height={10} />
        </g>
      ))}
      {/* Jharokha windows glowing in the dusk. */}
      <g fill="#f2a900" opacity={0.75}>
        {[340, 488, 512, 652].map((x) => (
          <path key={x} d={`M${x} 300 v-10 q5 -8 10 0 v10z`} />
        ))}
        {[392, 420, 576, 604].map((x) => (
          <path key={x} d={`M${x} 318 v-8 q4 -6 8 0 v8z`} />
        ))}
      </g>
    </g>
  );
}

function Valance() {
  const scallops: string[] = [];
  for (let x = 1000; x > 0; x -= 50) scallops.push(`Q${x - 25} 96 ${x - 50} 62`);
  const d = `M0 0 H1000 V62 ${scallops.join(' ')} Z`;
  const edge = `M1000 62 ${scallops.join(' ')}`;
  return (
    <g filter="url(#paper-edge)">
      <path d={d} fill="#a51e2a" />
      <path d={d} fill="url(#bandhani)" opacity={0.5} />
      <rect x={0} y={14} width={1000} height={10} fill="#f2a900" />
      <rect x={0} y={17} width={1000} height={4} fill="#0f7c7a" />
      <path d={edge} fill="none" stroke="#f2a900" strokeWidth={6} />
      {Array.from({ length: 21 }, (_, i) => i * 50).map((x) => (
        <g key={x}>
          <path d={`M${x} 62 v20`} stroke="#f2a900" strokeWidth={2} />
          <path d={`M${x - 4} 80 h8 l-1 12 h-6z`} fill="#f2a900" />
        </g>
      ))}
    </g>
  );
}

function Drape({ side, closed }: { side: 'left' | 'right'; closed: boolean }) {
  const isLeft = side === 'left';
  const d = isLeft
    ? 'M0 0 H520 Q500 300 520 560 H0 Z'
    : 'M1000 0 H480 Q500 300 480 560 H1000 Z';
  const trimX = isLeft ? 500 : 482;
  return (
    <g
      filter="url(#paper-edge)"
      style={{
        transformBox: 'fill-box',
        transformOrigin: isLeft ? 'left center' : 'right center',
        transform: `scaleX(${closed ? 1 : 0.2})`,
        transition: 'transform 1.6s cubic-bezier(0.65, 0, 0.25, 1)',
      }}
    >
      <path d={d} fill="url(#curtain-folds)" />
      <rect x={trimX} y={0} width={18} height={560} fill="#f2a900" />
      <rect x={trimX} y={0} width={18} height={560} fill="url(#bandhani)" opacity={0.6} />
    </g>
  );
}

export const StageBackdrop = memo(function StageBackdrop({ sunset }: { sunset: number }) {
  return (
    <g>
      <defs>
        <linearGradient id="dusk-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4a0f24" />
          <stop offset="0.35" stopColor="#8a1f2c" />
          <stop offset="0.65" stopColor="#d9662b" />
          <stop offset="0.85" stopColor="#f2a93b" />
        </linearGradient>
      </defs>
      <rect width={1000} height={560} fill="url(#dusk-sky)" />

      <g style={{ transform: `translateY(${sunset * 70}px)`, transition: 'transform 4s ease' }}>
        <circle cx={500} cy={250} r={150} fill="#f6c453" opacity={0.18} />
        <circle cx={500} cy={250} r={118} fill="#f6c453" opacity={0.28} />
        <circle cx={500} cy={250} r={92} fill="#f7b733" filter="url(#paper-edge)" />
      </g>

      <path d="M0 330 Q180 268 360 318 T720 300 T1000 320 V560 H0Z" fill="#c56a2d" filter="url(#paper-edge)" />
      <Fort />
      <Caravan y={300} scale={0.55} duration={70} delay={-20} fill="#6e2418" />
      <path d="M0 378 Q220 330 470 372 T1000 360 V560 H0Z" fill="#a8461f" filter="url(#paper-edge)" />
      <Caravan y={350} scale={0.75} duration={55} delay={-45} fill="#5a1a12" />
      <path d="M0 420 Q260 384 540 418 T1000 408 V560 H0Z" fill="#8c3318" filter="url(#paper-edge)" />
    </g>
  );
});

export const StageFront = memo(function StageFront({ curtainsClosed }: { curtainsClosed: boolean }) {
  return (
    <g>
      {/* Stage floor with a bunting skirt. */}
      <g filter="url(#paper-edge)">
        <rect x={0} y={470} width={1000} height={90} fill="#5a1a12" />
        <path d="M0 470 H1000" stroke="#f2a900" strokeWidth={6} />
        <path d="M0 494 H1000 M0 520 H1000" stroke="#3f120c" strokeWidth={2} />
        {Array.from({ length: 25 }, (_, i) => i * 40).map((x, i) => (
          <path
            key={x}
            d={`M${x} 474 h40 l-20 26z`}
            fill={i % 2 ? '#0f7c7a' : '#f2a900'}
          />
        ))}
      </g>
      <Drape side="left" closed={curtainsClosed} />
      <Drape side="right" closed={curtainsClosed} />
      <Valance />
    </g>
  );
});
