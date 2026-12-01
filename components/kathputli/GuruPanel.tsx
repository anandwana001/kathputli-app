'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Keyboard, Mic, MicOff, Send } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { GuruMessage, GuruStatus } from '@/lib/show/types';
import { PaperPanel } from './paper/Paper';

const STATUS_LABEL: Record<GuruStatus, string> = {
  offline: 'Waiting',
  arriving: 'Arriving…',
  listening: 'Listening',
  thinking: 'Thinking',
  speaking: 'Speaking',
  live: 'Live AI',
  disconnected: 'Disconnected',
};

function GuruAvatar({ speaking }: { speaking: boolean }) {
  return (
    <svg viewBox="0 0 64 64" className="h-14 w-14 shrink-0 rounded-full bg-cream ring-2 ring-marigold" aria-hidden>
      <ellipse cx={32} cy={38} rx={15} ry={17} fill="#ebb487" />
      <path d="M14 30 q-2 -22 18 -24 q20 2 18 24 q-18 -7 -36 0z" fill="#e2552b" />
      <path d="M16 22 q16 -8 32 0" stroke="#f2a900" strokeWidth={3.5} fill="none" />
      <path d="M20 14 q12 -6 24 0" stroke="#c1272d" strokeWidth={3} fill="none" />
      <circle cx={26} cy={36} r={2.2} fill="#2a1208" />
      <circle cx={38} cy={36} r={2.2} fill="#2a1208" />
      <path d="M22 31 q4 -3 8 0 M34 31 q4 -3 8 0" stroke="#f6e7c8" strokeWidth={2.2} fill="none" />
      <path d="M32 27 v-4" stroke="#c1272d" strokeWidth={2.5} />
      <ellipse
        cx={32}
        cy={49}
        rx={4}
        ry={speaking ? 3.4 : 1.2}
        fill="#7a1d1d"
        style={{ transition: 'ry 120ms ease' }}
        className={speaking ? 'kp-anim' : undefined}
      />
      <path
        d="M31 46 q-9 -5 -16 1 q-3 1 -4 -3 q1 7 8 6 q8 0 12 -2z M33 46 q9 -5 16 1 q3 1 4 -3 q-1 7 -8 6 q-8 0 -12 -2z"
        fill="#f6e7c8"
      />
    </svg>
  );
}

function VoiceOrb({
  status,
  micEnabled,
  disabled,
  onToggle,
}: {
  status: GuruStatus;
  micEnabled: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  const active = status === 'speaking' || status === 'listening';
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      aria-pressed={micEnabled}
      aria-label={micEnabled ? 'Mute microphone' : 'Unmute microphone'}
      className="relative flex h-20 w-20 items-center justify-center rounded-full disabled:opacity-60"
    >
      {active && micEnabled && (
        <>
          <span
            className="kp-anim absolute inset-0 rounded-full bg-marigold/50"
            style={{ animation: 'kp-ring 1.8s ease-out infinite' }}
          />
          <span
            className="kp-anim absolute inset-0 rounded-full bg-sindoor/50"
            style={{ animation: 'kp-ring 1.8s ease-out 0.6s infinite' }}
          />
        </>
      )}
      <span
        className={cn(
          'paper-btn relative h-20 w-20 rounded-full',
          micEnabled ? 'bg-[radial-gradient(circle_at_35%_30%,#f7c14a,#e2552b_55%,#a51e2a)]' : 'bg-plum-deep',
        )}
      >
        {micEnabled ? (
          status === 'speaking' ? (
            <span className="flex h-8 items-center gap-1" aria-hidden>
              {[0, 0.15, 0.3, 0.1, 0.25].map((d, i) => (
                <span
                  key={i}
                  className="kp-anim block h-full w-1.5 rounded-full bg-cream"
                  style={{ animation: `kp-bar 0.8s ease-in-out ${d}s infinite` }}
                />
              ))}
            </span>
          ) : (
            <Mic className="h-8 w-8 text-cream" aria-hidden />
          )
        ) : (
          <MicOff className="h-8 w-8 text-sand/80" aria-hidden />
        )}
      </span>
    </button>
  );
}

type GuruPanelProps = {
  status: GuruStatus;
  live: boolean;
  messages: GuruMessage[];
  micEnabled: boolean;
  onToggleMic?: () => void;
  onSendText?: (text: string) => void;
};

export function GuruPanel({
  status,
  live,
  messages,
  micEnabled,
  onToggleMic,
  onSendText,
}: GuruPanelProps) {
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  // Keep the newest line in view. Only the chat list scrolls, never the page.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !onSendText) return;
    onSendText(text);
    setDraft('');
  };

  const statusLive = live && status !== 'disconnected' && status !== 'arriving';

  return (
    <PaperPanel className="h-full" faceClassName="flex h-full flex-col p-4">
      <div className="flex items-center gap-3">
        <GuruAvatar speaking={status === 'speaking'} />
        <div className="min-w-0">
          <h2 className="font-display text-xl leading-tight text-cream xl:text-2xl">Kathputli Guru</h2>
          <p className="truncate text-xs text-sand/75">Live agent on Agora Conversational AI · Gemini Live</p>
        </div>
        <span
          className={cn(
            'ml-auto flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1',
            statusLive
              ? 'bg-peacock/30 text-[#9ff0d8] ring-[#3ad29f]/60'
              : 'bg-dusk-deep/70 text-sand/80 ring-marigold/30',
          )}
          role="status"
        >
          <span className={cn('h-2 w-2 rounded-full', statusLive ? 'kp-live-dot bg-[#3ad29f]' : 'bg-sand/50')} />
          {STATUS_LABEL[status]}
        </span>
      </div>

      <div
        ref={scrollRef}
        className="mt-4 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain pr-1"
        aria-live="polite"
        aria-label="Story so far"
      >
        {messages.map((m) => (
          <div
            key={m.id}
            className={cn(
              'kp-unfold max-w-[92%] rounded-2xl px-4 py-3 leading-relaxed shadow-[0_2px_0_rgba(20,3,8,0.5)]',
              m.from === 'guru'
                ? 'self-start rounded-tl-sm bg-plum-deep text-cream ring-1 ring-marigold/30'
                : 'self-end rounded-tr-sm bg-cream text-[#3a1a0c]',
              m.pending && 'opacity-80',
            )}
          >
            {m.from === 'guru' && <span className="mb-1 block text-xs font-semibold text-marigold">Guru</span>}
            {m.text}
            {m.pending && <span className="ml-1 inline-block animate-pulse">…</span>}
          </div>
        ))}
      </div>


      {typing && live && (
        <form onSubmit={submit} className="kp-unfold mt-4 flex gap-2">
          <label htmlFor="guru-text" className="sr-only">
            Message the Guru
          </label>
          <input
            id="guru-text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Tell the Guru what happens next…"
            className="min-w-0 flex-1 rounded-full bg-cream px-4 py-2 text-[#3a1a0c] placeholder:text-[#8a6a52] focus:outline-none focus:ring-2 focus:ring-marigold"
            autoFocus
          />
          <button type="submit" className="paper-btn h-10 w-10 shrink-0 bg-sindoor text-cream" aria-label="Send">
            <Send className="h-4 w-4" aria-hidden />
          </button>
        </form>
      )}

      <div className="mt-3 flex shrink-0 items-center justify-between">
        <button
          type="button"
          onClick={() => setTyping((v) => !v)}
          disabled={!live}
          aria-pressed={typing}
          aria-label="Type a message"
          className="paper-btn h-12 w-12 bg-plum-deep text-cream"
        >
          <Keyboard className="h-5 w-5" aria-hidden />
        </button>
        <VoiceOrb
          status={status}
          micEnabled={live && micEnabled}
          disabled={!live || !onToggleMic}
          onToggle={() => onToggleMic?.()}
        />
        {/* Balances the keyboard button so the voice orb stays centred. */}
        <span className="h-12 w-12" aria-hidden />
      </div>
      <p className="mt-1 shrink-0 text-center text-sm text-sand/80">
        {live ? (micEnabled ? 'Speak anytime with me' : 'Your mic is muted') : 'Start the show to begin'}
      </p>
    </PaperPanel>
  );
}
