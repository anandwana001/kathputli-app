# Agent Development Guide

This guide is for coding agents making changes in `agent-quickstart-nextjs`.

## How to Load

This repository uses progressive disclosure documentation. Docs live under `docs/ai/` in three levels.

1. Read [docs/ai/L0_repo_card.md](docs/ai/L0_repo_card.md) to identify the repo.
2. Load ALL 8 files in [docs/ai/L1/](docs/ai/L1/). They are small — load all upfront.
3. Follow L2 deep-dive links only when L1 isn't detailed enough. The index is at [docs/ai/L1/L2/_index.md](docs/ai/L1/L2/_index.md).

This repo declares `Recipe Role: base` in L0, so also read [docs/ai/RECIPE.md](docs/ai/RECIPE.md) when evaluating extension points, invariants, or stable contracts.

The sections below (Start Here, Patterns, Anti-Patterns, etc.) remain the canonical contributor handbook for hands-on work; the `docs/ai/` tree is the structured summary used by AI agents.

## Start Here

- Read [README.md](./README.md) for setup, commands, verification, and deployment.
- Use [docs/ai/RECIPE.md](docs/ai/RECIPE.md) for the base quickstart recipe contract.
- Use [docs/ai/L1/L2/from_scratch_bootstrap.md](docs/ai/L1/L2/from_scratch_bootstrap.md) for the baseline implementation map.
- Use [docs/ai/L1/L2/transcript_pipeline.md](docs/ai/L1/L2/transcript_pipeline.md) for transcript and RTM behavior.
- For layout and responsibilities inside `components/`, `app/api/`, and `lib/`, use [docs/ai/L1/03_code_map.md](docs/ai/L1/03_code_map.md) and [docs/ai/L1/02_architecture.md](docs/ai/L1/02_architecture.md).

## Current System Shape

- App shell: Next.js 16 App Router, React 19, and TypeScript
- Client RTC: `agora-rtc-react` hooks over `agora-rtc-sdk-ng`
- Messaging: `agora-rtm` for transcripts, agent state, metrics, and error events
- Toolkit core: `agora-agent-client-toolkit` for `AgoraVoiceAI`, transcript helpers, and turn status
- UI components: `agora-agent-uikit` for visualizer, transcript, and mic controls
- Server SDK: `agora-agents` for managed agent session startup
- API routes: token generation, agent invite, chat, and stop routes live in `app/api`
- Default agent config: Gemini Live MLLM when `NEXT_GEMINI_API_KEY` is set, otherwise Agora-managed STT, LLM, and TTS

## Supported Modes

### Local Development

- Run from the repo root with `pnpm run dev`.
- Next.js serves the app and the route handlers at `http://localhost:3000`.
- Local credentials are read from `.env.local`, usually written by `agora project env write .env.local`.

### Vercel Deployment

- Deploy the repository as a single Next.js app.
- Set `NEXT_PUBLIC_AGORA_APP_ID` and `NEXT_AGORA_APP_CERTIFICATE` in the deployment target.
- Keep `NEXT_AGORA_APP_CERTIFICATE` server-side only.

## Routing / Ownership

- UI and RTC/RTM client lifecycle live in `components`.
- Browser-facing API routes live in `app/api`.
- Shared constants and transcript normalization live in `lib`.
- If a workflow, request contract, or ownership boundary changes, update `README.md`, `AGENTS.md`, and the relevant `docs/ai/` files in the same change.

## Key Files

- `app/api/generate-agora-token/route.ts`: issues RTC + RTM tokens for the browser user.
- `app/api/invite-agent/route.ts`: starts the managed agent session; edit here for system prompt, VAD, model, or voice changes.
- `app/api/stop-conversation/route.ts`: stops the agent session.
- `app/api/chat/completions/route.ts`: optional OpenAI-compatible SSE proxy for a custom LLM (not wired by default).
- `components/LandingPage.tsx`: session bootstrap, RTM setup, provider wiring, and conversation lifecycle.
- `components/ConversationComponent.tsx`: RTC join, mic publication, `AgoraVoiceAI` init, transcript state, and renewals.
- `components/QuickstartConversationLayout.tsx`: in-call header, transcript rail, and controls dock.
- `components/QuickstartPipelineMetrics.tsx`: per-stage latency chips from `AGENT_METRICS`.
- `components/QuickstartTranscriptPanel.tsx`: live transcript rail.
- `lib/chat-completions.ts`: server-side custom LLM SSE handler factory; the route only exports `POST`.
- `lib/agora.ts`: shared agent UID defaults.
- `lib/conversation.ts`: transcript normalization and visualizer state mapping.
- `env.local.example`: local environment template.
- `scripts/verify-api-contracts.ts`: route contract verification.

## Kathputli Show UI

The quickstart's call UI is replaced by a paper-cut Rajasthani puppet theatre. The RTC/RTM lifecycle in `LandingPage.tsx` and `ConversationComponent.tsx` is unchanged; only what they render changed.

- `components/kathputli/ShowExperience.tsx`: the whole page. From `lg` up it is exactly one viewport (`h-dvh`, no page scroll): a compact header, then three columns (Your hands card · stage + lesson/showtime card + controls · Guru panel). The stage keeps its 1000:560 shape via `.kp-stage-box`/`.kp-stage-fit` (container query units in `app/globals.css`). Smaller screens stack and scroll. Rendered pre-show by `LandingPage` and live by `ConversationComponent`, which passes a `LiveShowSession` (`lib/show/types.ts`).
- Agora Live (`components/kathputli/AgoraLive.tsx`, `lib/show/agora-feed.ts`): the strip under the stage shows the RTC state, RTM signals sent and received, the Guru's state and the latest latency metric. "Under the hood" opens a log of real Agora events: agent start, RTC connection, Guru joined, agent state changes, interruptions, each `[LESSON]`/`[GESTURE]`/`[PERFORMANCE]` note sent, transcripts and image receipts. Events are logged in `ConversationComponent.tsx` with `logAgora(...)`; only log things that actually happened. The header and Guru panel credit Agora Conversational AI first and Gemini Live as the model.
- Decor: `Toran.tsx` (paper-cut bandhanwar of marigolds, mango leaves and mirror bells with two painted elephants, above the stage) and `Audience.tsx` (two rows of paper-cut villagers along the bottom of the page; they clap while `cheering`: during a performance, a gesture toast, or the first seconds after the curtains open). Both are decorative and `aria-hidden`.
- `components/kathputli/stage/`: SVG stage (`StageScene.tsx` backdrop, fort, valance, curtains) in a 1000×560 coordinate space.
- `components/kathputli/puppets/`: rigged Raja/Rani SVG puppets. `lib/show/puppet-pose.ts` holds the pose model and forward kinematics for the strings. `usePuppetPoses.ts` animates idle sway and, until hand tracking lands, lets the pointer drive each puppet (left half = Raja, right half = Rani).
- `components/kathputli/GuruPanel.tsx`: transcript bubbles, voice orb, and typed messages sent with `AgoraVoiceAI.sendText`. The agent echoes sent text back as a user turn, so the local echo is dropped once it appears.
- Paper look: `.paper-panel`, `.paper-btn`, `.paper-grain`, `.kp-*` in `app/globals.css`; SVG filters `#paper-edge` / `#paper-lift` and patterns in `components/kathputli/paper/Paper.tsx`.
- `app/api/invite-agent/route.ts` uses the Kathputli Guru prompt and greeting. With `NEXT_GEMINI_API_KEY` set it starts the agent on **Gemini Live** via `agent.withMllm(new GeminiLive({...}))` (model `NEXT_GEMINI_MODEL`, default `gemini-3.1-flash-live-preview`; voice `NEXT_GEMINI_VOICE`, default `Charon`; `inputModalities: ['audio','text']` so the app's text notes reach the model; Agora VAD turn detection). On Gemini the Guru speaks proper Hindi: the instructions open and close with a Hindi-only rule (`GURU_PROMPT_HINDI`, Google's recommended way to fix the spoken language of native-audio Live models; there is no separate language parameter for them), and the greeting and failure lines are in Devanagari. The app's `[LESSON]`/`[PERFORMANCE]`/`[GESTURE]` notes stay in English; the model voices them in Hindi. Without the key it falls back to the quickstart's reseller STT → LLM → TTS cascade. The cascade keeps English because its TTS voice is English. Before starting a Gemini agent, `lib/gemini-preflight.ts` checks the key and model with Google (cached 10 min). If Gemini would reject them, the route returns 502 with the reason, and the client shows it above the stage. Otherwise the agent reports RUNNING but never speaks, and the browser only sees a bare "Conversation AI Engine Error" code. The response's `pipeline` field tells the client which one is running (used for the pipeline chip). Avoid the SDK's default `models/gemini-3.8-live`, which goes through a preview-only route.

### Hand tracking

- MediaPipe VIDEO mode needs strictly increasing timestamps: always use `nextTimestamp()` from `lib/hands/landmarker.ts`, never rAF or `performance.now()` directly. Repeated detection failures rebuild the landmarker.
- The camera card ("Your hands") sits in the left column, never on the stage. `lib/hands/overlay.ts` draws the animated overlay every frame: a thread from each fingertip coloured by the string it pulls (thicker and brighter when pulled), a palm mandala, the skeleton, and a puppet name tag. `StringGuide` (in `ShowControls.tsx`) shows live per-string tension bars for both puppets.
- `components/kathputli/useHandTracking.ts` runs MediaPipe `HandLandmarker` (2 hands, GPU with CPU fallback, ~30 fps cap) on the self-view `<video>`. `lib/hands/landmarker.ts` loads the WASM and model from jsdelivr / Google storage; override with `NEXT_PUBLIC_MEDIAPIPE_WASM_URL` and `NEXT_PUBLIC_HAND_MODEL_URL` to self-host. Camera frames never leave the browser.
- String rig (`lib/hands/strings.ts`, single source of truth): the palm is the takla (move, lift, tilt the puppet), and one finger works one string: thumb → head (tuck to nod), index/pinky → the arm on their side of the screen, middle → body (curl to bow), ring → ghera skirt (straighten to flare). The stage draws a visible takla with five colour-coded strings whose thickness follows the pull.
- `lib/hands/mapping.ts` (`HandMapper`): the hand further left on screen drives the Raja, the other the Rani, each kept in its own lane of the stage. Each finger's bend is measured as straightness (`fingerStraightness`; thumb via `thumbReach`), auto-calibrated per finger to the viewer's own range (`RangeCalibrator`), and One-Euro smoothed (`lib/hands/one-euro.ts`).
- `lib/hands/gestures.ts` (`GestureEngine`): namaste, clap and wave, each with a cooldown. Fist and thumbs-up are deliberately not gestures: they would fight the finger strings. `lib/show/gesture-script.ts` maps each to puppet actions, a stage toast, and a `[GESTURE] …` note for the Guru.
- Per-frame data flows through a ref (`lib/show/bus.ts`), never React state. `usePuppetPoses` reads it in its animation loop; the pointer stays as a fallback when no hand is visible.
- Kathputli school (`lib/show/lesson.ts`, `components/kathputli/useLesson.ts`, `LessonCard.tsx`): every show starts with a 7-step lesson (hands up → takla → thumb/head → index & pinky/arms → middle/bow → ring/skirt → wave hello). Each step has a detector that reads `bus.controls` every frame; on success the next step is sent to the Guru as a `[LESSON] …` note (APPEND), which it teaches in its own words. Steps stay up at least 4 s, a hint is sent after 20 s, and the taught strings glow on stage and on the hand overlay (`focus`). After the last step (or "Skip lesson") the show switches to free play (`mode: 'free'`): hands keep working the puppets, and the Showtime card offers automatic performances. The lesson only runs while hands are tracked and the agent is in the channel. Gestures during the lesson feed the lesson, not the story.
- Performances (`lib/show/performances.ts`): Ghoomar dance (22 s), Royal greeting (12 s) and a mini story, "The Lost Jewel" (38 s, with a jewel prop). Each is a time function returning both poses (keyframe `track()` + `life()`/`walking()` motion) plus timed `[PERFORMANCE] …` narration beats. `ShowExperience` sets `bus.performance`; `usePuppetPoses` then follows the choreography instead of the hands, and gestures are ignored until it ends.
- Gesture notes go to the agent with `sendText` priority `APPEND` (max one per 5 s) and are filtered out of the chat transcript, as are `[LESSON]` and `[PERFORMANCE]` notes.

## Patterns

### StrictMode Guard (`isReady`)

Both `useJoin` and `useLocalMicrophoneTrack` are gated by `isReady` to prevent double initialization in React StrictMode dev mode. The cleanup fires synchronously before any `setTimeout`, so only the real second mount's timer fires.

```tsx
const [isReady, setIsReady] = useState(false);
useEffect(() => {
  let cancelled = false;
  const id = setTimeout(() => {
    if (!cancelled) setIsReady(true);
  }, 0);
  return () => {
    cancelled = true;
    clearTimeout(id);
    setIsReady(false);
  };
}, []);
const { isConnected: joinSuccess } = useJoin(config, isReady);
const { localMicrophoneTrack } = useLocalMicrophoneTrack(isReady);
```

### Hook Ownership

- `useJoin` owns `client.leave()`; never call it manually.
- `useLocalMicrophoneTrack` owns track lifecycle; do not manually call `.close()`.
- `usePublish` owns publish state; mute with `track.setEnabled()` and do not manually unpublish.

### AgoraVoiceAI Init

Initialize `AgoraVoiceAI` from `agora-agent-client-toolkit` inside `ConversationComponent`, gated on `isReady && joinSuccess`.

```tsx
useEffect(() => {
  if (!isReady || !joinSuccess) return;
  // AgoraVoiceAI.init() is called here exactly once.
}, [isReady, joinSuccess]);
```

`isReady` becomes true only after the StrictMode fake-unmount cycle completes. Once `isReady` is true, React does not double invoke the effect for later dependency changes such as `joinSuccess` becoming true.

### Transcript and UI Mapping

- Manage `transcript` and `agentState` through `useState` plus `ai.on(TRANSCRIPT_UPDATED, ...)` and `ai.on(AGENT_STATE_CHANGED, ...)`.
- The toolkit uses `uid="0"` as a sentinel for the local user's speech. Remap that value to `client.uid` before passing messages into `QuickstartTranscriptPanel`, or user speech renders on the agent side.
- Include `INTERRUPTED` turns in `messageList`; filter only `IN_PROGRESS`. If the agent's first turn is interrupted and omitted, `messageList` stays empty and the transcript panel never shows that first turn.

### Tokens and Styling

- RTM token access must come from `RtcTokenBuilder.buildTokenWithRtm`; a standard RTC-only token does not grant RTM access.
- Tailwind must scan uikit classes with `./node_modules/agora-agent-uikit/dist/**/*.{js,mjs}` in `tailwind.config.ts`.

## Working Rules

- Prefer the smallest change that keeps the quickstart copyable and production-style.
- Keep RTC client creation StrictMode-safe with `useRef`, not `useMemo`.
- Keep token generation on `RtcTokenBuilder.buildTokenWithRtm`.
- Keep transcript UID remapping aligned with the toolkit sentinel behavior.
- Do not require third-party vendor API keys unless the code actually introduces a BYOK provider path.
- Keep README, AGENTS, and `docs/ai/` aligned with implementation changes.

## Commands

From the repo root:

```bash
pnpm install
pnpm run doctor
pnpm run dev
pnpm run verify
```

Useful narrower checks:

```bash
pnpm run lint
pnpm run typecheck
pnpm run verify:api
pnpm run build
```

## Verification Safety

- Safe without live Agora credentials:
  - `pnpm run lint`
  - `pnpm run typecheck`
  - `pnpm run verify:api`
  - `pnpm run build`
- Requires local env setup but not a live Agora session:
  - `pnpm run doctor`
  - `pnpm run verify`
- Often blocked inside restricted sandboxes because of port binding or process spawning:
  - `pnpm run dev`

## Anti-Patterns / What NOT To Do

- Do not call `client.leave()` manually; it breaks `useJoin` cleanup.
- Do not call `localMicrophoneTrack.close()` manually; it breaks hook ownership.
- Do not remove the `isReady` guard.
- Do not set `reactStrictMode: false` as a workaround.
- Do not use the deprecated `turnDetection.type: 'agora_vad'` flat API; use `turnDetection.config.start_of_speech` and `turnDetection.config.end_of_speech`.
- Do not replace `RtcTokenBuilder.buildTokenWithRtm` with an RTC-only token builder.
- Do not hide SDK requirements only in `CLAUDE.md`; all agent-facing guidance belongs in `AGENTS.md`.

## Done Criteria

Before finishing a change:

1. Run the narrowest relevant verification command.
2. For shipped app/runtime changes, ensure `pnpm run verify` passes.
3. If you changed files in `components/` or `app/api/`, verify that `README.md`, this file, and the relevant `docs/ai/` files still match the implementation.
4. Update root README and affected docs when workflow, request contracts, architecture, or environment guidance changes.
5. If the change touches workflows, interfaces, gotchas, or security details, update the matching file under [docs/ai/L1/](docs/ai/L1/) and bump `Last Reviewed` in [docs/ai/L0_repo_card.md](docs/ai/L0_repo_card.md).

## Git Conventions

### Commit messages — conventional commits

- **Format:** `type: description` or `type(scope): description`
- **Types:** `feat:` (new feature), `fix:` (bug fix), `chore:` (maintenance, version bumps), `test:` (test additions/changes), `docs:` (documentation)
- **Scoped variant:** `feat(scope):`, `fix(scope):` — e.g. `feat(api): add stop-conversation status flag`
- **Lowercase after prefix** — `feat: add feature`, not `feat: Add feature`
- **Present tense** — "add feature", not "added feature"
- **PR number appended** — `feat: add feature (#123)`

### Branch names

- **Format:** `type/short-description` — lowercase, hyphen-separated
- **Types match commit types:** `feat/`, `fix/`, `chore/`, `test/`, `docs/`
- **Examples:** `feat/agent-metrics`, `fix/transcript-uid`, `docs/progressive-disclosure`

### General rules

- **No AI tool names** — never mention claude, cursor, copilot, cody, aider, gemini, codex, chatgpt, or gpt-3/4 in commit messages or PR descriptions.
- **No Co-Authored-By trailers** — omit AI attribution lines.
- **No `--no-verify`** — let git hooks run normally.
- **No git config changes** — do not modify `user.name` or `user.email`.

## Doc Commands

| Command         | When to use                                                  |
| --------------- | ------------------------------------------------------------ |
| generate docs   | No `docs/ai/` directory exists yet                           |
| update docs     | Code changed since the `Last Reviewed` date in L0            |
| test docs       | Verify docs give agents the right context (writes `docs/ai/test-results.md`) |
| fix docs        | Close findings from a docs review or test run                |

The generator and tester live in the [AgoraIO-Community/ai-devkit](https://github.com/AgoraIO-Community/ai-devkit) skill set. See the [progressive disclosure standard](https://github.com/AgoraIO-Community/ai-devkit/blob/main/docs/progressive-disclosure-standard.md) for the full specification.

### Stage vision

During a Gemini Live session, “Guru, what do you see?” captures the current SVG stage as an 800×448 JPEG and previews it. `sendStageImage` sends inline base64 through Agora RTM, waits up to 15 seconds for a matching image receipt, then asks Gemini to describe the snapshot in Hindi. Delivery failures remain visible and can be retried. This is an on-demand stage snapshot; camera frames remain local. Image receipt confirms Agora delivery, not model understanding; validate visual answers in a live session.

Stage vision also captures on completed user questions such as “What do you see?”, “Can you see?”, “Describe the stage”, and Hindi equivalents. The app’s own image question is excluded to avoid loops. JPEG dimensions and quality adapt to keep base64 below 28,000 characters, leaving room under Agora Signaling’s 32 KB message limit. Sending failures retain the SDK error detail.

Image receipts: Toolkit 2.10 discards `message.info` with zero/missing `turn_id`. Stage-image delivery also observes raw RTM `message.info`/`message.error`, matching the agent publisher and image UUID, so these receipts are not lost. Missing receipts still fail; publishing alone never establishes image delivery.
