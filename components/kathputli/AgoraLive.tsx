'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Image from 'next/image';
import { ChevronUp, Radio } from 'lucide-react';
import type { AgentPipeline } from '@/types/conversation';
import type { AgoraChannel, AgoraFeed } from '@/lib/show/agora-feed';
import type { GuruStatus } from '@/lib/show/types';
import { cn } from '@/lib/utils';
import type { QuickstartAgentMetric } from '../QuickstartPipelineMetrics';

// Makes the real-time layer visible: a compact strip under the stage that shows
// what Agora is carrying right now, and a live log of every event behind it.

const CHANNEL: Record<AgoraChannel, { label: string; className: string }> = {
  convoai: { label: 'ConvoAI', className: 'bg-sindoor text-cream' },
  rtc: { label: 'RTC', className: 'bg-peacock text-cream' },
  'rtm-out': { label: 'RTM ↑', className: 'bg-marigold text-ink' },
  'rtm-in': { label: 'RTM ↓', className: 'bg-haldi text-ink' },
  agent: { label: 'Agent', className: 'bg-plum text-cream ring-1 ring-marigold/50' },
};

const GURU_LABEL: Record<GuruStatus, string> = {
  offline: 'waiting',
  arriving: 'joining',
  listening: 'listening',
  thinking: 'thinking',
  speaking: 'speaking',
  live: 'ready',
  disconnected: 'disconnected',
};

function Pill({ children, className, title }: { children: ReactNode; className?: string; title?: string }) {
  return (
    <span
      title={title}
      className={cn(
        'flex shrink-0 items-center gap-1.5 rounded-full bg-dusk-deep/80 px-2.5 py-0.5 text-[11px] text-cream ring-1 ring-marigold/30',
        className,
      )}
    >
      {children}
    </span>
  );
}

const time = (at: number) =>
  new Date(at).toLocaleTimeString([], { minute: '2-digit', second: '2-digit' });

export function AgoraLiveStrip({
  feed,
  connectionState,
  status,
  metrics,
  pipeline,
  issues,
}: {
  feed: AgoraFeed;
  connectionState: string;
  status: GuruStatus;
  metrics: QuickstartAgentMetric[];
  pipeline?: AgentPipeline;
  /** The quickstart's connection-issues indicator (errors and details). */
  issues: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const latest = metrics[metrics.length - 1];
  const connected = connectionState === 'CONNECTED';
  const newest = feed.items[0];

  // Close the log when clicking anywhere else.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <div className="flex flex-wrap items-center gap-2 rounded-full bg-cream/95 py-1 pl-2 pr-1 text-ink shadow-[0_2px_0_rgba(20,3,8,0.5)]">
        <span className="flex items-center gap-1.5 pl-1">
          <Image src="/agora-logo-rgb-blue.svg" alt="Agora" width={52} height={15} className="h-[15px] w-auto" />
          <span className="text-xs font-bold uppercase tracking-wide text-[#099dfd]">Live</span>
        </span>
        <Pill>
          <span className={cn('h-2 w-2 rounded-full', connected ? 'kp-live-dot bg-[#3ad29f]' : 'bg-marigold')} />
          RTC {connected ? 'connected' : connectionState.toLowerCase()}
        </Pill>
        <Pill>
          <Radio className="h-3 w-3 text-marigold" aria-hidden />
          RTM {feed.sent}↑ {feed.received}↓
        </Pill>
        <Pill title={pipeline === 'gemini-live' ? 'Agent on Gemini Live' : 'Agent on STT → LLM → TTS'}>
          Guru · {GURU_LABEL[status]}
        </Pill>
        {latest && (
          <Pill title={`${latest.type} ${latest.name}`}>
            {latest.name.replace(/[_-]+/g, ' ')} {Math.round(latest.value)} ms
          </Pill>
        )}
        <span className="flex items-center">{issues}</span>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="agora-live-log"
          className="paper-btn bg-[#099dfd] px-3 py-0.5 text-xs text-white"
        >
          Under the hood <ChevronUp className={cn('h-3.5 w-3.5 transition-transform', !open && 'rotate-180')} aria-hidden />
        </button>
      </div>

      {/* Latest event, always visible so the strip feels alive. */}
      {newest && !open && (
        <p key={newest.id} className="kp-unfold mt-1 truncate text-center text-[11px] text-sand/85" aria-live="polite">
          <span className={cn('mr-1.5 rounded px-1 py-px text-[10px] font-bold', CHANNEL[newest.channel].className)}>
            {CHANNEL[newest.channel].label}
          </span>
          {newest.text}
        </p>
      )}

      {open && (
        <div
          id="agora-live-log"
          className="kp-unfold absolute bottom-full left-1/2 z-40 mb-2 w-[min(92vw,460px)] -translate-x-1/2 rounded-2xl bg-dusk-deep/95 p-3 text-cream shadow-[0_3px_0_rgba(20,3,8,0.7),0_14px_28px_rgba(20,3,8,0.55)] ring-2 ring-[#099dfd]/70"
        >
          <p className="font-display text-base text-[#5cc2ff]">What Agora is doing right now</p>
          <p className="mt-0.5 text-[11px] leading-snug text-sand/75">
            Hand tracking and the puppets stay in your browser. Your voice, the Guru&rsquo;s voice, and every lesson,
            gesture and performance signal travel over Agora.
          </p>
          <ol className="mt-2 max-h-[38vh] space-y-1 overflow-y-auto pr-1">
            {feed.items.length === 0 && <li className="text-xs text-sand/60">Waiting for the first event…</li>}
            {feed.items.map((item) => (
              <li key={item.id} className="flex items-start gap-2 text-xs leading-snug">
                <span className="w-9 shrink-0 tabular-nums text-sand/50">{time(item.at)}</span>
                <span
                  className={cn(
                    'w-16 shrink-0 rounded px-1 py-px text-center text-[10px] font-bold',
                    CHANNEL[item.channel].className,
                  )}
                >
                  {CHANNEL[item.channel].label}
                </span>
                <span className="min-w-0">{item.text}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
