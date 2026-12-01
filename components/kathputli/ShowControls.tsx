'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import { Camera, CameraOff, Hand, Mic, MicOff, VideoOff } from 'lucide-react';
import { drawHandOverlay } from '@/lib/hands/overlay';
import { STRINGS } from '@/lib/hands/strings';
import type { ShowBus } from '@/lib/show/bus';
import { cn } from '@/lib/utils';
import type { TrackerStatus } from './useHandTracking';

export type CameraState = 'off' | 'starting' | 'on' | 'blocked';

/**
 * Owns the puppeteer's camera stream. Frames stay in the browser: the stream feeds
 * the self-view and the hand tracker, and is never published to the channel.
 */
export function useCamera(enabled: boolean) {
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const [state, setState] = useState<CameraState>('off');

  useEffect(() => {
    if (!enabled || !video) {
      setState('off');
      return;
    }
    let stream: MediaStream | null = null;
    let cancelled = false;
    setState('starting');
    navigator.mediaDevices
      ?.getUserMedia({ video: { width: 640, height: 480, facingMode: 'user' }, audio: false })
      .then((s) => {
        if (cancelled) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = s;
        video.srcObject = s;
        setState('on');
      })
      .catch(() => !cancelled && setState('blocked'));
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
      video.srcObject = null;
    };
  }, [enabled, video]);

  return { state, video, setVideo };
}

// Overlay fades out over this long after the last tracked frame.
const OVERLAY_FADE_MS = 400;

/** Redraws the animated hand overlay every display frame from the latest tracked hands. */
function useHandOverlay(canvasRef: RefObject<HTMLCanvasElement | null>, bus: RefObject<ShowBus>) {
  useEffect(() => {
    let raf = 0;
    const loop = (now: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const { hands, handsAt, focus } = bus.current;
        const alpha = Math.max(0, 1 - (now - handsAt) / OVERLAY_FADE_MS);
        drawHandOverlay(canvas, hands, now, alpha, focus);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [canvasRef, bus]);
}

const TRACKER_LABEL: Record<TrackerStatus, string> = {
  off: 'Hand control off',
  loading: 'Loading hand tracker…',
  ready: 'Show both hands',
  error: 'Hand tracker failed to load',
};

/** The puppeteer's mirrored camera with the tracked hand skeletons drawn over it. */
export function SelfView({
  cameraState,
  setVideo,
  bus,
  trackerStatus,
  handCount,
}: {
  cameraState: CameraState;
  setVideo: (el: HTMLVideoElement | null) => void;
  bus: RefObject<ShowBus>;
  trackerStatus: TrackerStatus;
  handCount: number;
}) {
  const overlayRef = useRef<HTMLCanvasElement>(null);
  useHandOverlay(overlayRef, bus);
  const tracking = trackerStatus === 'ready' && cameraState === 'on';
  return (
    <div className="mx-auto max-w-[440px] overflow-hidden rounded-2xl bg-dusk-deep shadow-[0_3px_0_rgba(20,3,8,0.7),0_10px_18px_rgba(20,3,8,0.5)] ring-2 ring-cream/90 lg:max-w-none">
      <div className="relative aspect-[4/3]">
        <video
          ref={setVideo}
          autoPlay
          playsInline
          muted
          className={cn('h-full w-full -scale-x-100 object-cover', cameraState !== 'on' && 'invisible')}
        />
        <canvas ref={overlayRef} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden />
        {cameraState !== 'on' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-plum-deep p-2 text-center text-xs text-sand/80">
            <VideoOff className="h-5 w-5" aria-hidden />
            {cameraState === 'blocked'
              ? 'Camera blocked'
              : cameraState === 'starting'
                ? 'Waking the camera…'
                : 'Camera off'}
          </div>
        )}
        {cameraState === 'on' && (
          <span className="absolute right-1.5 top-1.5 rounded-full bg-dusk-deep/85 px-2 py-0.5 text-[10px] font-semibold text-cream sm:text-[11px]">
            {tracking
              ? handCount === 0
                ? 'Show both hands'
                : `${handCount} ${handCount === 1 ? 'hand' : 'hands'} tracked`
              : TRACKER_LABEL[trackerStatus]}
          </span>
        )}
        <span className="absolute bottom-1.5 left-1.5 flex items-center gap-1.5 rounded-full bg-dusk-deep/85 px-2 py-0.5 text-[11px] font-semibold text-cream sm:text-xs">
          <span className={cn('h-2 w-2 rounded-full', tracking && handCount > 0 ? 'bg-[#3ad29f]' : cameraState === 'on' ? 'bg-marigold' : 'bg-sand/50')} />
          You (Puppet Controller)
        </span>
      </div>
    </div>
  );
}

function ToggleChip({
  icon,
  label,
  on,
  onClick,
  disabled,
  withSwitch,
}: {
  icon: React.ReactNode;
  label: string;
  on: boolean;
  onClick: () => void;
  disabled?: boolean;
  withSwitch?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={on}
      className={cn('paper-btn gap-2.5 px-4 py-2 text-left', on ? 'bg-plum' : 'bg-dusk-deep')}
    >
      {icon}
      <span className="leading-tight">
        <span className="block text-xs font-semibold text-cream">{label}</span>
        <span className="block text-[11px] text-sand/75">{on ? 'On' : 'Off'}</span>
      </span>
      {withSwitch && (
        <span
          aria-hidden
          className={cn(
            'relative ml-1 h-5 w-9 rounded-full transition-colors',
            on ? 'bg-marigold' : 'bg-plum-deep ring-1 ring-sand/30',
          )}
        >
          <span
            className={cn(
              'absolute top-0.5 h-4 w-4 rounded-full bg-cream transition-transform',
              on ? 'translate-x-[18px]' : 'translate-x-0.5',
            )}
          />
        </span>
      )}
    </button>
  );
}

export function ControlBar({
  live,
  handControl,
  onToggleHandControl,
  micEnabled,
  onToggleMic,
  cameraOn,
  onToggleCamera,
  primary,
}: {
  live: boolean;
  handControl: boolean;
  onToggleHandControl: () => void;
  micEnabled: boolean;
  onToggleMic?: () => void;
  cameraOn: boolean;
  onToggleCamera: () => void;
  primary: React.ReactNode;
}) {
  return (
    <div
      role="toolbar"
      aria-label="Show controls"
      className="flex flex-wrap items-center justify-center gap-2 sm:gap-3"
    >
      <ToggleChip
        icon={<Hand className="h-5 w-5 text-marigold" aria-hidden />}
        label="Hand Control"
        on={handControl}
        onClick={onToggleHandControl}
        withSwitch
      />
      <ToggleChip
        icon={
          live && micEnabled ? (
            <Mic className="h-5 w-5 text-marigold" aria-hidden />
          ) : (
            <MicOff className="h-5 w-5 text-sand/70" aria-hidden />
          )
        }
        label="Mic"
        on={live && micEnabled}
        onClick={() => onToggleMic?.()}
        disabled={!live || !onToggleMic}
      />
      <ToggleChip
        icon={
          cameraOn ? (
            <Camera className="h-5 w-5 text-marigold" aria-hidden />
          ) : (
            <CameraOff className="h-5 w-5 text-sand/70" aria-hidden />
          )
        }
        label="Camera"
        on={cameraOn}
        onClick={onToggleCamera}
      />
      {primary}
    </div>
  );
}

/**
 * Which finger works which string, with live tension bars for each puppet so the
 * puppeteer can see exactly what every finger is doing. Bars are written straight
 * to the DOM each frame (no React re-render).
 */
export function StringGuide({ bus, live }: { bus: RefObject<ShowBus>; live: boolean }) {
  const bars = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    if (!live) return;
    let raf = 0;
    const loop = () => {
      const { controls } = bus.current;
      STRINGS.forEach((s, row) => {
        ([0, 1] as const).forEach((slot) => {
          const el = bars.current[row * 2 + slot];
          const pull = controls[slot]?.pulls[s.part];
          if (el) {
            el.style.transform = `scaleX(${pull ?? 0})`;
            el.style.opacity = pull === undefined ? '0.25' : '1';
          }
        });
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [bus, live]);

  return (
    <div className="mt-3">
      <div className="mb-1.5 flex items-center justify-between px-1 text-[11px] uppercase tracking-wide text-sand/70">
        <span>String guide</span>
        {live && (
          <span className="flex gap-3">
            <span className="text-marigold">Raja</span>
            <span className="text-[#ff8fbb]">Rani</span>
          </span>
        )}
      </div>
      <ul className="space-y-1.5">
        {STRINGS.map((s, row) => (
          <li key={s.part} className="flex items-center gap-2 text-xs">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-black/30" style={{ background: s.color }} />
            <span className="min-w-0 flex-1 leading-tight">
              <span className="font-semibold text-cream">{s.finger}</span>
              <span className="text-sand/75"> → {s.label}</span>
            </span>
            {live &&
              ([0, 1] as const).map((slot) => (
                <span key={slot} className="relative h-1.5 w-8 shrink-0 overflow-hidden rounded-full bg-dusk-deep">
                  <span
                    ref={(el) => {
                      bars.current[row * 2 + slot] = el;
                    }}
                    className="absolute inset-0 origin-left rounded-full"
                    style={{ background: s.color, transform: 'scaleX(0)' }}
                  />
                </span>
              ))}
          </li>
        ))}
      </ul>
      <p className="mt-2 px-1 text-[11px] leading-snug text-sand/65">
        Your palm is the takla: move it to walk the puppet, raise it to lift, tilt it to sway. Straighten a
        finger to pull its string, curl it to let go.
      </p>
    </div>
  );
}
