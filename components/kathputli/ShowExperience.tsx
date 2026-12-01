'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Hand, Loader2, Sparkles } from 'lucide-react';
import type { TrackedHand } from '@/lib/hands/geometry';
import { GestureEngine, type GestureEvent } from '@/lib/hands/gestures';
import { HandMapper } from '@/lib/hands/mapping';
import { createShowBus } from '@/lib/show/bus';
import { cueFor } from '@/lib/show/gesture-script';
import { PERFORMANCE_PREFIX, performanceById, type PerformanceId } from '@/lib/show/performances';
import type { GuruMessage, LiveShowSession } from '@/lib/show/types';
import { GuruPanel } from './GuruPanel';
import { PaperDefs, PaperPanel } from './paper/Paper';
import { ControlBar, SelfView, StringGuide, useCamera } from './ShowControls';
import { SiteHeader } from './SiteChrome';
import { captureStage } from '@/lib/show/capture-stage';
import { Stage } from './stage/Stage';
import { LessonCard } from './LessonCard';
import { useHandTracking } from './useHandTracking';
import { Audience } from './Audience';
import { Toran } from './Toran';
import { useLesson, type LessonMode } from './useLesson';

const PRE_SHOW_MESSAGES: GuruMessage[] = [
  {
    id: 'intro',
    from: 'guru',
    text: 'Namaste! I am your Kathputli Guru. Open the curtains and I will teach you the art of kathputli. 👋',
  },
  {
    id: 'intro-2',
    from: 'guru',
    text: 'First you learn the strings, one finger at a time. Then the stage is yours, or the troupe can dance and act a little tale for you!',
  },
];

// Gesture notes to the Guru are rate-limited so it narrates moments, not every twitch.
const GURU_GESTURE_COOLDOWN_MS = 5000;
const GESTURE_TOAST_MS = 1600;

// If the agent never reports in, open the curtains anyway so the stage is usable.
const CURTAIN_FALLBACK_MS = 6000;

type ShowExperienceProps = {
  /** Present once a session is running. */
  session?: LiveShowSession;
  onStart?: () => void;
  starting?: boolean;
  error?: string | null;
  /** Non-fatal warning shown above the stage (e.g. the agent failed to join). */
  notice?: string | null;
  /** Connection status and latency chips, shown under the controls during a show. */
  diagnostics?: ReactNode;
  /** Hidden media elements that must stay mounted (remote agent audio). */
  children?: ReactNode;
};

export function ShowExperience({
  session,
  onStart,
  starting,
  error,
  notice,
  diagnostics,
  children,
}: ShowExperienceProps) {
  const stageContainer = useRef<HTMLDivElement>(null);
  const seeingRef = useRef(false);
  const [seeing, setSeeing] = useState(false);
  const [stagePreview, setStagePreview] = useState<string | null>(null);
  const [visionMessage, setVisionMessage] = useState('');
  const seeStage = useCallback(async () => {
    if (seeingRef.current || !session?.onSeeStage) return;
    seeingRef.current = true;
    setSeeing(true);
    setVisionMessage('Sending the stage to the Guru…');
    try {
      const svg = stageContainer.current?.querySelector('svg');
      if (!svg) throw new Error('The stage is not ready. Please try again.');
      const image = await captureStage(svg);
      setStagePreview(image);
      await session.onSeeStage(image);
      setVisionMessage('Stage received. Listen to the Guru, or ask about this snapshot.');
    } catch (error) {
      setVisionMessage(error instanceof Error ? error.message : 'Could not share the stage. Please try again.');
    } finally {
      seeingRef.current = false;
      setSeeing(false);
    }
  }, [session]);
  const lastVisionQuestion = useRef<string | null>(null);
  useEffect(() => {
    if (!session?.onSeeStage || !session.agentConnected) return;
    const latest = session.messages.filter((message) => message.from === 'you').at(-1);
    if (!latest || latest.pending || latest.id === lastVisionQuestion.current) return;
    const text = latest.text.toLowerCase();
    // Never react to the app's own follow-up question after an image receipt.
    if (text.includes('snapshot i just shared')) return;
    if (!/(what (?:do|can|are) you (?:able to )?see|what(?:'s| is) (?:on|in) (?:the )?stage|can you see|describe (?:the |this )?(?:stage|scene)|क्या.*(?:देख|दिख)|(?:kya|kyā).*(?:dekh|dikh))/.test(text)) return;
    lastVisionQuestion.current = latest.id;
    void seeStage();
  }, [session, seeStage]);
  const live = Boolean(session);
  const [handControl, setHandControl] = useState(true);
  const [cameraOn, setCameraOn] = useState(false);
  const [curtainFallback, setCurtainFallback] = useState(false);
  const [gestureToast, setGestureToast] = useState<{ id: number; emoji: string; label: string } | null>(
    null,
  );

  // Hand tracking → puppets. Per-frame data flows through refs, never React state.
  const bus = useRef(createShowBus());
  const [mapper] = useState(() => new HandMapper());
  const [gestures] = useState(() => new GestureEngine());
  const lastGuruNote = useRef(-Infinity);
  const camera = useCamera(cameraOn);

  // The camera wakes up with the show; the viewer can switch it off any time.
  useEffect(() => {
    setCameraOn(live);
  }, [live]);

  useEffect(() => {
    if (!live) {
      setCurtainFallback(false);
      return;
    }
    const id = setTimeout(() => setCurtainFallback(true), CURTAIN_FALLBACK_MS);
    return () => clearTimeout(id);
  }, [live]);

  useEffect(() => {
    if (!gestureToast) return;
    const id = setTimeout(() => setGestureToast(null), GESTURE_TOAST_MS);
    return () => clearTimeout(id);
  }, [gestureToast]);

  // The lesson is created after the tracker (it needs its status), so gestures reach
  // it through this ref.
  const lessonRef = useRef<{ mode: LessonMode; onGesture: (e: GestureEvent) => void } | null>(null);

  const onGesture = session?.onGesture;
  const handleGesture = useCallback(
    (event: GestureEvent) => {
      const cue = cueFor(event);
      const now = performance.now();
      // During an automatic performance the hands are resting, so gestures are ignored.
      if (bus.current.performance) return;
      bus.current.actions.push(...cue.actions.map((a) => ({ ...a, start: now })));
      setGestureToast({ id: now, emoji: cue.emoji, label: cue.label });
      // During the lesson, gestures are exercises for the Guru's school, not story beats.
      if (lessonRef.current?.mode === 'lesson') {
        lessonRef.current.onGesture(event);
        return;
      }
      if (onGesture && now - lastGuruNote.current > GURU_GESTURE_COOLDOWN_MS) {
        lastGuruNote.current = now;
        onGesture(cue.note);
      }
    },
    [onGesture],
  );

  const handleHandFrame = useCallback(
    (hands: TrackedHand[], t: number) => {
      const { controls, assigned } = mapper.update(hands, t);
      bus.current.controls = controls;
      const events = gestures.update(assigned, t);
      if (assigned.length) {
        bus.current.hands = assigned.flatMap(({ slot, hand }) => {
          const control = controls[slot];
          return control
            ? [{ slot, points: hand.points, pulls: control.pulls, leftArmFinger: control.leftArmFinger }]
            : [];
        });
        bus.current.handsAt = t;
      }
      for (const event of events) handleGesture(event);
    },
    [mapper, gestures, handleGesture],
  );

  const tracker = useHandTracking({
    video: camera.video,
    enabled: live && handControl && camera.state === 'on',
    onFrame: handleHandFrame,
  });

  // The Guru's kathputli school runs once hands are tracked and the Guru has joined.
  const lessonActive =
    live && handControl && camera.state === 'on' && tracker.status === 'ready' && Boolean(session?.agentConnected);
  const lesson = useLesson({ bus, active: lessonActive, coach: session?.onCoach });
  const lessonFocus = useMemo(
    () => (live && lesson.mode === 'lesson' ? lesson.step.focus : []),
    [live, lesson.mode, lesson.step],
  );
  useEffect(() => {
    lessonRef.current = { mode: lesson.mode, onGesture: lesson.onGesture };
    bus.current.focus = lessonFocus;
  }, [lesson.mode, lesson.onGesture, lessonFocus]);
  const lessonWaiting = !session?.agentConnected
    ? 'Waiting for the Guru to arrive…'
    : !handControl
      ? 'Turn on Hand Control to start the lesson.'
      : camera.state !== 'on'
        ? 'Turn on your camera to start the lesson.'
        : 'Loading the hand tracker…';

  // Automatic performances: the choreography drives the puppets through the bus and the
  // Guru narrates on timed beats. Hands take the strings back when it ends.
  const [activePerf, setActivePerf] = useState<PerformanceId | null>(null);
  const perfTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const coach = session?.onCoach;
  const stopPerformance = useCallback(() => {
    perfTimers.current.forEach(clearTimeout);
    perfTimers.current = [];
    bus.current.performance = null;
    setActivePerf(null);
  }, []);
  const startPerformance = useCallback(
    (id: PerformanceId) => {
      stopPerformance();
      const show = performanceById(id);
      bus.current.performance = { id, start: performance.now() };
      bus.current.actions = [];
      setActivePerf(id);
      perfTimers.current = [
        ...show.beats.map((b) => setTimeout(() => coach?.(`${PERFORMANCE_PREFIX} ${b.note}`), b.t * 1000)),
        setTimeout(stopPerformance, show.duration * 1000 + 300),
      ];
    },
    [coach, stopPerformance],
  );
  useEffect(() => {
    if (!live) stopPerformance();
  }, [live, stopPerformance]);
  useEffect(() => () => perfTimers.current.forEach(clearTimeout), []);
  const practiseAgain = useCallback(() => {
    stopPerformance();
    lesson.practiseAgain();
  }, [stopPerformance, lesson]);

  const curtainsOpen = live && (session!.agentConnected || curtainFallback);

  // The crowd claps for a few seconds when the curtains first open.
  const [curtainsJustOpened, setCurtainsJustOpened] = useState(false);
  useEffect(() => {
    if (!curtainsOpen) return;
    setCurtainsJustOpened(true);
    const id = setTimeout(() => setCurtainsJustOpened(false), 4000);
    return () => clearTimeout(id);
  }, [curtainsOpen]);

  const messages = session?.messages.length ? session.messages : PRE_SHOW_MESSAGES;
  const guruTurns = useMemo(() => messages.filter((m) => m.from === 'guru').length, [messages]);
  // The sun sinks behind the fort as the story goes on.
  const sunset = live ? Math.min(1, guruTurns / 12) : 0;
  const energy = session?.status === 'speaking' ? 1.5 : 1;

  const startButton = (
    <button
      type="button"
      onClick={onStart}
      disabled={starting || !onStart}
      className="paper-btn bg-sindoor px-6 py-3 text-lg text-cream"
    >
      {starting ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <Sparkles className="h-5 w-5" aria-hidden />}
      {starting ? 'Opening curtains…' : 'Start the Show'}
    </button>
  );

  // Before the show the call to action lives on the curtains, so the bar only needs End Show.
  const primaryAction = live ? (
    <button type="button" onClick={session!.onEnd} className="paper-btn bg-[#e0262f] px-6 py-2.5 text-base text-cream">
      End Show
    </button>
  ) : null;

  const handsCard = (
    <PaperPanel className="h-full" faceClassName="flex h-full flex-col p-3">
      <h2 className="flex shrink-0 items-center gap-2 px-1 pb-2 font-display text-lg text-marigold">
        <Hand className="h-4 w-4" aria-hidden /> Your hands
      </h2>
      <div className="shrink-0">
        {live ? (
          <SelfView
            cameraState={camera.state}
            setVideo={camera.setVideo}
            bus={bus}
            trackerStatus={tracker.status}
            handCount={tracker.handCount}
          />
        ) : (
          <p className="px-1 text-sm leading-relaxed text-sand/85">
            When the show starts, your camera appears here. Raise both hands: your left hand moves the{' '}
            <span className="font-semibold text-marigold">Raja</span>, your right hand the{' '}
            <span className="font-semibold text-[#ff8fbb]">Rani</span>.
          </p>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <StringGuide bus={bus} live={live && handControl} />
      </div>
    </PaperPanel>
  );

  return (
    <div className="kp-page relative flex min-h-dvh flex-col lg:h-dvh lg:overflow-hidden">
      <PaperDefs />
      <SiteHeader />

      {(notice || error) && (
        <p
          role="alert"
          className="absolute left-1/2 top-16 z-30 max-w-xl -translate-x-1/2 rounded-2xl bg-sindoor-deep px-4 py-2 text-center text-sm text-cream ring-1 ring-marigold/50"
        >
          {error ?? notice}
        </p>
      )}

      {/* Laptop and up: one screen, three columns, nothing scrolls but the chat.
          Smaller screens stack the columns and scroll. */}
      <main className="relative z-10 grid min-h-0 flex-1 gap-4 p-3 sm:p-4 lg:grid-cols-[clamp(220px,19vw,300px)_minmax(0,1fr)_clamp(280px,23vw,380px)]">
        <aside className="order-2 min-h-0 min-w-0 lg:order-1">{handsCard}</aside>

        <section aria-label="Puppet stage" className="order-1 flex min-h-0 min-w-0 flex-col gap-3 lg:order-2">
          <div className="hidden h-[clamp(44px,7vh,72px)] shrink-0 sm:block">
            <Toran />
          </div>
          <div className="kp-stage-box flex min-h-0 flex-1 items-center justify-center">
            <div className="kp-stage-fit" ref={stageContainer}>
              <Stage
                live={live}
                curtainsOpen={curtainsOpen}
                energy={energy}
                sunset={sunset}
                viewers={session?.viewers ?? 0}
                bus={bus}
                focus={lessonFocus}
                banner={
                  gestureToast && (
                    <span key={gestureToast.id} className="kp-unfold paper-btn bg-cream px-4 py-1.5 text-base text-ink">
                      <span aria-hidden className="text-xl">
                        {gestureToast.emoji}
                      </span>
                      {gestureToast.label}
                    </span>
                  )
                }
                curtainOverlay={!live ? startButton : undefined}
              />
            </div>
          </div>
          {session?.onSeeStage && (
            <div className="flex shrink-0 items-center gap-3 rounded-xl bg-dusk-deep/70 p-2">
              <button type="button" className="paper-btn px-3 py-2 text-sm disabled:opacity-50" onClick={seeStage} disabled={seeing || !session.agentConnected || !curtainsOpen}>
                {seeing ? 'Sharing stage…' : 'Guru, what do you see?'}
              </button>
              {stagePreview && (
                // A local data URL of the exact stage image sent to the Guru.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={stagePreview} alt="Stage snapshot shared with the Guru" width={96} height={54} className="rounded-md" />
              )}
              <p role="status" className="text-xs text-sand/80">{visionMessage || 'Ask “What do you see?” or share a snapshot. Camera stays local.'}</p>
            </div>
          )}
          {live && (
            <div className="shrink-0">
              <LessonCard
                mode={lesson.mode}
                stepIndex={lesson.stepIndex}
                step={lesson.step}
                view={lesson.view}
                active={lessonActive}
                waitingReason={lessonWaiting}
                onSkip={lesson.skip}
                onPractise={practiseAgain}
                running={activePerf ? performanceById(activePerf) : null}
                onPerform={startPerformance}
                onStop={stopPerformance}
              />
            </div>
          )}
          <div className="flex shrink-0 flex-wrap items-center justify-center gap-x-3 gap-y-2">
            <ControlBar
              live={live}
              handControl={handControl}
              onToggleHandControl={() => setHandControl((v) => !v)}
              micEnabled={session?.micEnabled ?? false}
              onToggleMic={session?.onToggleMic}
              cameraOn={cameraOn}
              onToggleCamera={() => setCameraOn((v) => !v)}
              primary={primaryAction}
            />
            {diagnostics && (
              <div className="flex flex-wrap items-center gap-2 rounded-full bg-cream/95 px-3 py-1 text-ink shadow-[0_2px_0_rgba(20,3,8,0.5)]">
                {diagnostics}
              </div>
            )}
          </div>
        </section>

        <aside className="order-3 h-[560px] min-h-0 min-w-0 lg:h-auto">
          <GuruPanel
            status={session?.status ?? 'offline'}
            live={live}
            messages={messages}
            micEnabled={session?.micEnabled ?? false}
            onToggleMic={session?.onToggleMic}
            onSendText={session?.onSendText}
          />
        </aside>
      </main>

      {/* The village audience watching from the front, below everything else. */}
      <div className="relative z-0 -mt-2 h-[clamp(56px,10vh,110px)] shrink-0">
        <Audience cheering={Boolean(activePerf) || Boolean(gestureToast) || curtainsJustOpened} />
      </div>

      {children}
    </div>
  );
}
