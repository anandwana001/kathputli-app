# AI Kathputli – Live Puppet Show · Build Plan

A web demo where you move your hands in front of the camera to control two Rajasthani kathputli puppets, while **Kathputli Guru**, a voice storyteller running on **Gemini Live** through **Agora Conversational AI**, narrates and improvises the story with you. The whole site uses a layered **paper‑cut** look with a Rajasthani palette.

---

## 1. What the demo has to prove (success criteria)

1. Open the site, allow camera and mic, and click **Start Show**. The Guru greets you within about 2 s.
2. Both hands are tracked at 30 fps or more. Each hand drives one puppet, and the puppet moves within about 50 ms of your hand.
3. Named gestures (namaste, wave, clap, fist, open palm, etc.) set off puppet actions, and the Guru reacts out loud ("Ah, the Raja bows to the Rani!").
4. You can talk over the Guru at any point (barge‑in) and steer the story by voice or with the quick‑pick chips.
5. Everything on screen, including the stage, curtains, puppets, panels, and buttons, feels like stacked, hand‑cut paper.

---

## 2. Architecture

```
┌──────────────────────── Browser (Next.js client) ────────────────────────┐
│                                                                          │
│  Camera ──► MediaPipe Hand Landmarker (WASM/GPU, local, never leaves PC) │
│                │ 21 landmarks × 2 hands @ 30–60fps                       │
│                ▼                                                         │
│        Gesture Engine ──► Puppet Rig (SVG + string physics, 60fps)       │
│                │  (continuous pose)        ▲                             │
│                │                           │ stage cues from transcript  │
│                ▼ discrete events (throttled)                             │
│        Agent Toolkit .sendText()  ◄── transcripts / agent state ──┐      │
│                │ (RTM)                                             │     │
│  Mic ──► Agora RTC (publish audio) ◄── Guru voice (subscribe) ─────┤     │
└────────────────┼───────────────────────────────────────────────────┼─────┘
                 │                                                   │
        Agora SD‑RTN (RTC audio + RTM data channel) ─────────────────┘
                 │
        Agora ConvoAI Engine ── mllm.vendor = "gemini" ──► Gemini Live
                 ▲
   Next.js API routes: /api/generate-agora-token, /api/invite-agent, /api/stop-conversation
```

**Key design decision:** hand tracking and puppet animation run **entirely in the browser**. Sending puppet motion through the LLM round trip would feel laggy, so the AI never moves the puppets frame by frame. Gemini only receives **meaningful gesture events** as text, such as `[GESTURE] Raja: namaste`, and narrates around them. In the other direction, the Guru can trigger **stage cues** (lighting, backdrop, a puppet bowing) that we detect from its transcript.

| Layer | Choice | Why |
|---|---|---|
| Base app | Official `agent-quickstart-nextjs` (Next 16, React 19, pnpm) | Agora's skill requires starting from the official sample, and it already has token, invite, and stop routes plus the RTM toolkit wired up |
| Voice AI | Agora ConvoAI + **Gemini Live MLLM** (`vendor: "gemini"`) | One speech‑to‑speech model with no separate ASR or TTS, so latency is low and interruptions feel natural |
| Client signalling | `agora-agent-client-toolkit` 2.10 (`sendText`, `useTranscript`, agent state) | Already in the quickstart |
| Hand tracking | `@mediapipe/tasks-vision` HandLandmarker | Free, on‑device, handles 2 hands, runs on GPU in the browser |
| Puppet rendering | SVG paper cut‑outs + custom Verlet string physics (or `matter-js`) | Puppets that hang from strings are a pendulum/rope problem, and Verlet gives a believable sway |
| UI motion | Framer Motion + CSS 3D transforms | Gives the "paper unfolds" feel on panels, curtains, and transitions |
| Styling | Tailwind (already in the quickstart) plus design tokens | |

---

## 3. Agora + Gemini Live configuration

Change `app/api/invite-agent/route.ts`: replace the STT → LLM → TTS chain with the **MLLM** block. Based on the Agora Gemini Live doc:

```jsonc
"mllm": {
  "enable": true,
  "vendor": "gemini",
  "api_key": "<GEMINI_API_KEY>",           // server env: NEXT_GEMINI_API_KEY
  "params": {
    "model": "gemini-3.1-flash-live-preview",
    "instructions": "<KATHPUTLI_GURU_PROMPT>",
    "voice": "Charon",                      // try Charon / Puck / Fenrir for the Guru
    "affective_dialog": true,               // reacts to the kids' excitement
    "proactive_audio": false,
    "transcribe_agent": true,               // needed for stage cues + captions
    "transcribe_user": true,
    "http_options": { "api_version": "v1beta" }
  },
  "input_modalities":  ["audio", "text"],   // "text" is REQUIRED so gesture events via sendText reach Gemini
  "output_modalities": ["audio"],
  "turn_detection": {
    "mode": "agora_vad",
    "agora_vad_config": { "interrupt_duration_ms": 160, "prefix_padding_ms": 800,
                          "silence_duration_ms": 640, "threshold": 0.5 }
  },
  "greeting_message": "Namaste! I am your Kathputli Guru. Shall our story be a royal adventure, a funny village tale, or something you imagine?",
  "failure_message": "Ek pal rukiye… the puppets are tangled, one moment!"
}
```

Keep the quickstart's `advanced_features.enable_rtm: true` and `parameters.data_channel: "rtm"`, `enable_metrics`, `enable_error_message`. Without these, `sendText` and the agent‑state events don't work.

**Gotchas to respect** (from the Agora skill):
- Use `location`, not `region`, if we move to Vertex AI later.
- `/join` success ≠ agent in channel → wait for RTC `user-joined` before showing "Guru is live".
- RTM login identity must match the RTM token subject.
- Keep the `uid="0"` → local UID remap in transcripts.
- Set `idleTimeout` and `expiresIn`, and always call `/stop-conversation` on **End Show**.

**Need to confirm in the TS SDK before coding:** whether `agora-agents` exposes a `GeminiLive`/MLLM builder (`agent.withMllm(...)`) or whether we pass the raw `mllm` block. The skill points to the SDK README for this. If neither works, fall back to the raw REST `/join` payload above.

### Guru system prompt (outline)
- Persona: a warm, playful puppeteer from Jaipur who mixes in a little Hindi/Rajasthani ("Padharo mhare des!").
- Voice rules: 1–3 short sentences per turn, never list things, ask one question at a time.
- **Gesture contract:** "Messages that start with `[GESTURE]` describe what the audience's puppets just did. Don't read them aloud. Weave them into the story within one sentence."
- **Stage‑cue contract:** "When the scene changes, say one of these phrases naturally: *'the sun sets over the fort'*, *'the desert wind blows'*, *'the palace lamps glow'*, *'the drums begin'*." The client detects these phrases in the agent transcript and changes the backdrop. Because Gemini speaks everything it outputs, we use natural phrases instead of visible tags.
- Story modes: Royal adventure (Amar Singh Rathore style), Funny village tale, Make my own story.

---

## 4. Gesture engine

**Hand → puppet mapping (continuous, every frame)**
- Left hand → **Raja**, right hand → **Rani** (after mirror correction). If only one hand is visible, it controls whichever puppet is closer.
- Wrist x/y → position of the puppet's control bar (the wooden *takla*), with smoothing (One‑Euro filter).
- Index fingertip → right‑arm string. Middle fingertip → left‑arm string. Hand roll → head tilt. Palm height change → knee bend or jump.
- Strings stay attached from the control bar to the puppet joints, and Verlet physics adds the natural swing and lag.

**Discrete gestures → actions + AI events** (classified from landmark geometry, with debounce of at least 400 ms and a per‑gesture cooldown of about 3 s before sending to the AI)

| Gesture | Puppet action | `sendText` to Guru |
|---|---|---|
| Namaste (palms together) | Both puppets bow | `[GESTURE] Both puppets bow with namaste` |
| Open palm wave | Puppet waves | `[GESTURE] Raja waves` |
| Fist | Raja draws sword / stomps | `[GESTURE] Raja raises his sword` |
| Two hands apart → together fast | Puppets meet / clash | `[GESTURE] The puppets rush toward each other` |
| Clap | Dhol beat + confetti of paper petals | `[GESTURE] The audience claps` |
| Thumbs up | Puppet nods | `[GESTURE] Rani nods yes` |
| Rapid shake | Ghoomar spin (Rani) | `[GESTURE] Rani spins in a ghoomar dance` |

Send gesture events with `priority: APPEND` so they don't cut off the Guru mid‑sentence. Only big moments like a clash use `INTERRUPTED`.

**Fallbacks:** keyboard and mouse controls (for demo tables with bad lighting), and a "Hand Control" toggle like the one in the mock.

---

## 5. Paper‑cut Rajasthani design system

**Visual language**
- Every surface is a **cut paper layer**: hard, slightly irregular edges (SVG paths with ~1–2 px jitter), a paper‑fibre texture (a low‑opacity noise overlay), and stacked **drop shadows** (`0 2px 0`, `0 6px 12px`) to give real depth.
- Built in **depth layers**: sky → sun → fort silhouettes and camels → dunes → stage arch → curtains → puppets → stage floor → UI. Moving the mouse or hands gives a few pixels of parallax.
- **Palette tokens:** `--sindoor #C1272D`, `--marigold #F2A900`, `--haldi #E8B923`, `--indigo-neel #1F2A6B`, `--peacock #0F7C7A`, `--maroon-dusk #4A0E1E`, `--sand #E9C99A`, `--paper-cream #F6E7C8`, with a dark mode based on maroon‑dusk.
- **Patterns:** bandhani dots, leheriya waves, and jharokha arches as reusable SVG `<pattern>`s for panel borders. Mirror‑work (shisha) sparkles on hover.
- **Type:** a display serif with Devanagari support for headings (for example *Yatra One* or *Rozha One* for titles, *Tiro Devanagari*), plus *Mukta* or *Poppins* for UI text.

**Motion**
- Curtains open as paper panels pulling apart with a slight fold (CSS 3D `rotateY` on segments).
- Panels "unfold" in (scaleY from a crease) and buttons press in like card stock (shadow shrinks).
- Idle loops: lanterns sway, desert wind animates layers with sine offsets, the sun slowly sets as the story goes on.
- The Guru avatar's mouth and voice ring follow the agent audio volume (the visualizer in `agora-agent-uikit`, restyled).
- Respect `prefers-reduced-motion`.

**Puppets**
- Raja and Rani are each built from about 10 SVG pieces (head + pagdi/odhni, torso, upper and lower arms, hands, skirt/angarkha, legs) linked by pivots, the way a real kathputli is. They have no legs or only short legs, and their skirts swirl.
- Commission or illustrate them as flat paper cut‑outs with layered patterns, so they match the reference mock but in a paper style rather than 3D.

**Screens (from the reference mock)**
Top nav (Home, Demos, About the Art, How it Works, *Powered by Gemini Live · Agora*) · left **Experience** rail (Kathputli live, and later Kavad / Phad / Bahurupiya / Kalbelia shown as "coming soon") · centre **stage** with Live badge and a self‑view PIP showing the landmark overlay · right **Guru panel** (avatar, live captions, story chips, mic orb) · control bar (Hand Control, Mic, Camera, Share, End Show) · footer of three feature cards.

---

## 6. Project structure (added on top of the quickstart)

```
app/
  page.tsx                  ← landing / pre‑show (paper curtain closed)
  show/page.tsx             ← live stage
  api/…                     ← quickstart routes (invite-agent → Gemini MLLM)
components/
  stage/Stage.tsx, Backdrop.tsx, Curtains.tsx, Lanterns.tsx
  puppets/Puppet.tsx, rigs/raja.ts, rigs/rani.ts, StringPhysics.ts
  guru/GuruPanel.tsx, Captions.tsx, StoryChips.tsx, VoiceOrb.tsx
  controls/ControlBar.tsx, SelfView.tsx
  paper/PaperCard.tsx, PaperButton.tsx, patterns.tsx   ← design system
lib/
  hands/landmarker.ts, smoothing.ts, gestures.ts, mapping.ts
  show/eventBridge.ts       ← gesture → sendText (throttle), transcript → stage cue
  show/cues.ts
```

---

## 7. Phased delivery

| Phase | Outcome | Est. |
|---|---|---|
| **0. Baseline** | `agora init` / clone `agent-quickstart-nextjs`, set `.env.local`, run `pnpm dev`, and talk to the default agent end to end (this is the Agora skill's baseline gate) | 0.5 d |
| **1. Gemini Live swap** | Change invite‑agent to the MLLM Gemini block + Guru prompt + `input_modalities: ["audio","text"]`. Check that `sendText` from a debug button makes the Guru react | 0.5–1 d |
| **2. Hand tracking** | MediaPipe in a Web Worker / GPU delegate, self‑view PIP with landmark overlay, smoothing, two‑hand assignment | 1–1.5 d |
| **3. Puppet rig** | Rigged SVG Raja and Rani, string physics, continuous mapping, keyboard fallback | 2 d |
| **4. Gesture events** | Classifier + cooldowns + eventBridge → Guru. Transcript stage‑cue detector → backdrop changes | 1 d |
| **5. Paper‑cut UI** | Design tokens, PaperCard/Button, stage layers, curtains, Guru panel, nav and rails, motion polish | 2–3 d |
| **6. Polish & demo‑hardening** | Lighting and fallback modes, reduced motion, mobile layout (stage only), latency HUD (toolkit metrics), End Show cleanup, deploy to Vercel | 1–1.5 d |

**Total: about 8–10 working days for one developer**, or roughly 5 if an illustrator does the art in parallel.

---

## 8. Risks & mitigations

| Risk | Mitigation |
|---|---|
| Gemini speaks gesture text aloud or over‑reacts to every event | Prompt contract, throttling, `APPEND` priority, batch several gestures into one event |
| Gesture misclassification under booth lighting | Confidence thresholds, hold‑to‑confirm for some gestures, keyboard fallback, on‑screen gesture hints |
| CPU load from MediaPipe + physics + 3D CSS | Run landmarker on GPU delegate in a worker, cap at 30 fps inference while rendering at 60 fps, use `will-change` only on moving layers |
| `gemini-3.1-flash-live-preview` is a preview model and may change | Keep the model name in env, test on demo day. Pick a voice before the event |
| Leaving agents running after the demo (20 PCU cap) | `idleTimeout`, End Show → stop route, `beforeunload` stop beacon |
| Privacy at a public booth | Camera frames never leave the browser. Only text gesture labels and mic audio go to the cloud. State this on the landing page |

---

## 9. Things to have ready

- Agora project with **ConvoAI enabled**, plus its App ID and App Certificate
- **Gemini API key** from Google AI Studio
- Node 22+, pnpm, Agora CLI ≥ 0.2.1
- Puppet and backdrop artwork (SVG), either from an illustrator or generated and then vectorised

## 10. Optional stretch ideas
- `sendImage` a snapshot of the stage every so often so the Guru can "see" the scene (check that the Gemini MLLM path on Agora accepts images).
- An audience mode where viewers join the same RTC channel (the "3 viewers" badge) and their claps are sent over RTM.
- Hindi / Hinglish story mode.
- Fill in the other Experience tiles (Kavad story box, Phad living painting) with the same paper engine.
