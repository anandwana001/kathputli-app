'use client';

import { Check, GraduationCap, RotateCcw, SkipForward, Square } from 'lucide-react';
import { STRING_COLOR } from '@/lib/hands/strings';
import { LESSON_STEPS, type LessonStep, type StepState } from '@/lib/show/lesson';
import { PERFORMANCES, type Performance, type PerformanceId } from '@/lib/show/performances';
import { cn } from '@/lib/utils';
import type { LessonMode } from './useLesson';
import { PaperPanel } from './paper/Paper';

function StepDots({ current, mode }: { current: number; mode: LessonMode }) {
  return (
    <ol className="flex items-center gap-1.5" aria-label="Lesson steps">
      {LESSON_STEPS.map((s, i) => {
        const done = mode === 'free' || i < current;
        const now = mode === 'lesson' && i === current;
        return (
          <li
            key={s.id}
            title={s.title}
            aria-current={now ? 'step' : undefined}
            className={cn(
              'flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ring-1',
              done && 'bg-marigold text-ink ring-marigold',
              now && 'bg-sindoor text-cream ring-2 ring-marigold',
              !done && !now && 'bg-dusk-deep text-sand/60 ring-sand/30',
            )}
          >
            {done ? <Check className="h-3 w-3" aria-hidden /> : i + 1}
          </li>
        );
      })}
    </ol>
  );
}

/** Where the finger is now against the slack (left) and pulled (right) zones. */
function Meter({ step, view }: { step: LessonStep; view: StepState }) {
  const color = step.focus[0] ? STRING_COLOR[step.focus[0]] : '#f2a900';
  if (!view.meter) {
    return (
      <div className="h-3 overflow-hidden rounded-full bg-dusk-deep ring-1 ring-marigold/30">
        <div
          className="h-full rounded-full transition-[width] duration-150"
          style={{ width: `${Math.round(view.progress * 100)}%`, background: color }}
        />
      </div>
    );
  }
  const { value, low, high } = view.meter;
  return (
    <div>
      <div className="relative h-3 rounded-full bg-dusk-deep ring-1 ring-marigold/30">
        <div className="absolute inset-y-0 left-0 rounded-l-full bg-sand/15" style={{ width: `${low * 100}%` }} />
        <div
          className="absolute inset-y-0 right-0 rounded-r-full"
          style={{ width: `${(1 - high) * 100}%`, background: `${color}40` }}
        />
        <div
          className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-cream transition-[left] duration-100"
          style={{ left: `${value * 100}%`, background: color }}
        />
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-sand/70">
        <span>slack (curled)</span>
        <span>pulled (straight)</span>
      </div>
    </div>
  );
}

export function LessonCard({
  mode,
  stepIndex,
  step,
  view,
  active,
  waitingReason,
  onSkip,
  onPractise,
  running,
  onPerform,
  onStop,
}: {
  mode: LessonMode;
  stepIndex: number;
  step: LessonStep;
  view: StepState;
  active: boolean;
  /** Why the lesson is paused, when it is. */
  waitingReason: string;
  onSkip: () => void;
  onPractise: () => void;
  /** The automatic performance playing now, if any. */
  running: Performance | null;
  onPerform: (id: PerformanceId) => void;
  onStop: () => void;
}) {
  if (mode === 'free') {
    return (
      <PaperPanel tone="dusk" radius={18} faceClassName="px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <GraduationCap className="h-5 w-5 shrink-0 text-marigold" aria-hidden />
          <p className="min-w-0 flex-1 text-sm text-cream">
            <span className="font-display text-lg text-marigold">Showtime!</span>{' '}
            {running
              ? 'The troupe is performing. Sit back and watch.'
              : 'Play the strings with your hands, or ask the troupe to perform:'}
          </p>
          <button type="button" onClick={onPractise} className="paper-btn bg-plum px-3 py-1 text-xs text-cream">
            <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Practise again
          </button>
        </div>
        {running ? (
          <div className="mt-2 flex items-center gap-3">
            <span className="text-sm font-semibold text-cream">
              {running.emoji} {running.title}
            </span>
            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-dusk-deep ring-1 ring-marigold/30">
              <div
                className="h-full origin-left rounded-full bg-marigold"
                style={{ animation: `kp-progress ${running.duration}s linear both` }}
              />
            </div>
            <button type="button" onClick={onStop} className="paper-btn bg-sindoor px-3 py-1 text-xs text-cream">
              <Square className="h-3 w-3" aria-hidden /> Stop
            </button>
          </div>
        ) : (
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {PERFORMANCES.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onPerform(p.id)}
                className="paper-btn justify-start rounded-2xl bg-plum px-3 py-2 text-left text-cream"
              >
                <span className="text-2xl" aria-hidden>
                  {p.emoji}
                </span>
                <span className="min-w-0 leading-tight">
                  <span className="block text-sm font-semibold">{p.title}</span>
                  <span className="block truncate text-[11px] font-normal text-sand/75">{p.subtitle}</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </PaperPanel>
    );
  }

  return (
    <PaperPanel tone="dusk" radius={18} faceClassName="px-4 py-3" className="kp-unfold">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GraduationCap className="h-5 w-5 text-marigold" aria-hidden />
          <span className="font-display text-lg text-marigold">Kathputli school</span>
          <span className="text-xs text-sand/70">
            Step {stepIndex + 1} of {LESSON_STEPS.length}
          </span>
        </div>
        <StepDots current={stepIndex} mode={mode} />
        <button type="button" onClick={onSkip} className="paper-btn bg-plum px-3 py-1 text-xs text-cream">
          <SkipForward className="h-3.5 w-3.5" aria-hidden /> Skip lesson
        </button>
      </div>

      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="min-w-0 sm:w-1/2">
          <p className="flex items-center gap-2 font-semibold text-cream">
            <span
              className="rounded-full px-2 py-0.5 text-xs text-ink"
              style={{ background: step.focus[0] ? STRING_COLOR[step.focus[0]] : '#f2a900' }}
            >
              {step.finger}
            </span>
            {step.title}
            {view.done && <Check className="h-4 w-4 text-[#3ad29f]" aria-label="Done" />}
          </p>
          <p className="mt-1 text-sm leading-snug text-sand/85">
            {active ? step.instruction : waitingReason}
          </p>
        </div>
        <div className={cn('min-w-0 flex-1', !active && 'opacity-40')}>
          <Meter step={step} view={view} />
          {view.count && <p className="mt-1 text-right text-xs font-semibold text-cream">{view.count}</p>}
        </div>
      </div>
    </PaperPanel>
  );
}
