'use client';

import { useCallback, useState, type ReactNode, type RefObject } from 'react';
import { Users } from 'lucide-react';
import type { StringPart } from '@/lib/hands/strings';
import type { ShowBus } from '@/lib/show/bus';
import { handPoints, type Point } from '@/lib/show/puppet-pose';
import { Puppet } from '../puppets/Puppet';
import { usePuppetPoses, type StagePointer } from '../puppets/usePuppetPoses';
import { StageBackdrop, StageFront } from './StageScene';

type StageProps = {
  live: boolean;
  curtainsOpen: boolean;
  energy: number;
  sunset: number;
  viewers: number;
  /** Hand controls and gesture actions from the tracker. */
  bus: RefObject<ShowBus>;
  /** Strings the Guru is teaching right now. */
  focus?: StringPart[];
  /** Short-lived callout at the top of the stage (gesture feedback). */
  banner?: ReactNode;
  /** Rendered over the closed curtains (the pre-show call to action). */
  curtainOverlay?: ReactNode;
};

/** The sparkling jewel prop from the mini story, held in a puppet's hand. */
function Jewel({ at }: { at: Point }) {
  return (
    <g transform={`translate(${at.x} ${at.y - 6})`}>
      <circle r={16} fill="#9ff0ff" opacity={0.3} className="kp-glow" />
      <path d="M0 -10 L8 -2 L0 10 L-8 -2 Z" fill="#3ec6ff" stroke="#fffaf0" strokeWidth={1.5} />
      <path d="M-8 -2 H8 M0 -10 L-3 -2 L0 10 M0 -10 L3 -2" stroke="#fffaf0" strokeWidth={0.8} fill="none" />
      <path d="M12 -14 l1.5 4 l4 1.5 l-4 1.5 l-1.5 4 l-1.5 -4 l-4 -1.5 l4 -1.5 z" fill="#fffaf0" className="kp-glow" />
    </g>
  );
}

export function Stage({
  live,
  curtainsOpen,
  energy,
  sunset,
  viewers,
  bus,
  focus,
  banner,
  curtainOverlay,
}: StageProps) {
  const [pointer, setPointer] = useState<StagePointer>(null);
  const {
    poses: [raja, rani],
    jewel,
  } = usePuppetPoses({
    energy: curtainsOpen ? energy : 0.4,
    pointer: curtainsOpen ? pointer : null,
    bus,
  });

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setPointer({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height });
  }, []);

  return (
    <div
      className="relative w-full overflow-hidden rounded-[22px] shadow-[0_3px_0_rgba(20,3,8,0.7),0_18px_30px_rgba(20,3,8,0.5)] ring-2 ring-marigold/70"
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setPointer(null)}
    >
      <svg
        viewBox="0 0 1000 560"
        preserveAspectRatio="xMidYMid slice"
        className="block aspect-[1000/560] h-auto w-full"
        role="img"
        aria-label="Puppet theatre stage with the Raja and Rani kathputli puppets in front of a desert fort at dusk"
      >
        <StageBackdrop sunset={sunset} />
        <Puppet kind="raja" pose={raja} focus={focus} />
        <Puppet kind="rani" pose={rani} focus={focus} />
        {jewel && <Jewel at={handPoints(jewel.holder === 0 ? raja : rani)[jewel.hand]} />}
        <StageFront curtainsClosed={!curtainsOpen} />
      </svg>

      <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between sm:inset-x-4 sm:top-4">
        <span className="paper-btn pointer-events-auto bg-dusk-deep/90 px-3 py-1 text-xs sm:text-sm">
          <span
            className={`h-2.5 w-2.5 rounded-full ${live ? 'kp-live-dot bg-[#ff3b3b]' : 'bg-sand/60'}`}
          />
          {live ? 'Live Show' : 'Curtain closed'}
        </span>
        {live && (
          <span className="paper-btn pointer-events-auto bg-dusk-deep/90 px-3 py-1 text-xs sm:text-sm">
            <Users className="h-3.5 w-3.5" aria-hidden />
            {viewers} {viewers === 1 ? 'viewer' : 'viewers'}
          </span>
        )}
      </div>

      {banner && curtainsOpen && (
        <div className="pointer-events-none absolute inset-x-0 top-[17%] flex justify-center">{banner}</div>
      )}

      {curtainOverlay && !curtainsOpen && (
        <div className="absolute inset-0 flex items-center justify-center p-4">{curtainOverlay}</div>
      )}
    </div>
  );
}
