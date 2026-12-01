# AI Kathputli – Live Puppet Show

A real-time AI puppet show built on **[Agora Conversational AI](https://www.agora.io/en/products/conversational-ai-engine/)**. You work a traditional Rajasthani **kathputli** (string puppet) with your bare hands, while a live AI **Kathputli Guru** teaches you the strings, listens, talks back in Hindi and narrates the show.

**Agora** runs the live voice agent and carries every real-time signal between you and the Guru. **Google Gemini Live** is the Guru's brain. Your hands work the strings: each finger pulls one string on the puppet.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D22-brightgreen)](https://nodejs.org/)

<!-- Add a demo GIF or YouTube link here, e.g.
[![Watch the demo](docs/demo-thumbnail.png)](https://youtu.be/...) -->

## What Agora does here

Everything live between you and the Guru runs on Agora. In the app, press **Under the hood** on the **Agora Live** strip under the stage to watch these events as they happen.

| | What Agora handles | Where in this app |
|---|---|---|
| **Live voice agent** | Agora Conversational AI starts the Guru with one REST call and runs the live session with Gemini Live for you: no WebSocket to manage, no audio pipeline to build. | `app/api/invite-agent/route.ts` (`agora-agents` SDK, `GeminiLive`) |
| **Real-time voice** | Your mic streams to the Guru and its voice streams back over Agora RTC (SD-RTN). | `components/ConversationComponent.tsx` |
| **Turn-taking and interruption** | Agora's voice activity detection decides when you started and stopped talking. Talk over the Guru and it stops to listen. | `turnDetection` in the invite route |
| **Signals to the Guru** | Every lesson step, gesture and performance cue is a text message over Agora RTM, so the AI knows what your hands are doing without ever seeing your camera. | `sendText` with `[LESSON]`, `[GESTURE]`, `[PERFORMANCE]` notes |
| **Transcripts and state back** | The Guru's words, and whether it is listening, thinking or speaking, arrive over Agora RTM. They drive the chat panel and the voice orb. | `agora-agent-client-toolkit` |
| **Images with receipts** | "Guru, what do you see?" sends a stage snapshot over Agora RTM and waits for Agora's delivery receipt. | `lib/show/send-stage-image.ts` |
| **Swap the brain, keep the app** | The same browser code runs on Gemini Live or on an STT → LLM → TTS pipeline. Only the server config changes. | `NEXT_GEMINI_API_KEY` fallback |
| **Secure by default** | Short-lived RTC + RTM tokens from your App Certificate, minted on the server. | `app/api/generate-agora-token/route.ts` |

## What you can do

- **Be the puppeteer.** Raise both hands: your left hand moves the **Raja**, your right hand the **Rani**. Your palm is the *takla* (the wooden control bar), and each finger pulls one string.
- **Talk to the Guru anytime.** It listens, answers in Hindi, and stops mid-sentence when you interrupt, all over Agora.
- **Learn from the Guru.** Every show opens with a 7-step lesson. The Guru teaches one finger at a time, out loud, and only moves on when the hand tracker sees you get it right.
- **Watch the troupe perform.** After the lesson, press a button for an automatic performance: a **Ghoomar dance**, a **Royal greeting**, or a mini story, **"The Lost Jewel"**. The Guru narrates each scene as it happens.
- **Show the Guru the stage.** Ask *"Guru, what do you see?"* and it looks at a snapshot of the stage and describes it.
- **Feel the strings.** Glowing threads, coloured by the string they pull, rise from your fingertips on the camera view, and the matching strings on the stage tighten as you pull.
- **See Agora at work.** The **Agora Live** strip shows the voice connection, signals sent and received, the Guru's state and latency. **Under the hood** opens a live log of every event.
- **Paper-cut Rajasthani stage.** Hand-cut paper layers, a desert fort at dusk, a marigold toran with painted elephants, and a village audience that claps along.

## The string rig

| Your hand | String | Puppet part | What it does |
|---|---|---|---|
| Palm | the takla itself | whole puppet | move to walk, raise to lift, tilt to sway |
| Thumb | gold | head | tuck it in to nod, stretch it out to look up |
| Index / little finger | teal / blue | arms | each raises the arm on its side of the screen |
| Middle finger | cream | body | curl it to bow, straighten to stand tall |
| Ring finger | pink | ghera skirt | straighten it to flare the skirt |

Each finger's range is calibrated to your own hand as you play, so a full curl always reads as "slack" and a straight finger as "pulled". Waving, clapping and a namaste are recognised as gestures, and the Guru reacts to them.

## How it works

The key design choice: **the puppets never go through the AI.** Hand tracking and animation run locally at camera speed. Only short notes about what is happening ("the Raja waved", "teach the thumb next") travel to the Guru.

```mermaid
flowchart LR
  subgraph browser["Your browser (Next.js)"]
    cam["Camera"] --> mp["MediaPipe hand tracking<br/>on-device"]
    mp --> rig["String rig"] --> puppets["Puppets<br/>every frame, no AI"]
    mp --> checks["Lesson + gesture checks"]
    mic["Mic"]
    ui["Guru voice + chat panel"]
  end

  subgraph agora["Agora"]
    rtc["RTC<br/>real-time voice"]
    rtm["RTM<br/>signals + transcripts"]
    convo["Conversational AI Engine<br/>turn-taking + interruption"]
  end

  api["Next.js API<br/>tokens + invite-agent"]
  gemini["Gemini Live<br/>the Guru's brain"]

  mic --> rtc
  checks -- "text notes" --> rtm
  rtc <--> convo
  rtm <--> convo
  convo <--> gemini
  rtc -- "Guru's voice" --> ui
  rtm -- "transcripts + state" --> ui
  api -- "one REST call starts the agent" --> convo

  classDef agoraNode fill:#099dfd,stroke:#0a2540,color:#ffffff
  class rtc,rtm,convo agoraNode
```

- **Voice:** the browser joins an Agora RTC channel. `app/api/invite-agent` starts an Agora ConvoAI agent in the same channel using the `agora-agents` server SDK's `GeminiLive` MLLM vendor: one speech-to-speech model instead of a speech-to-text → LLM → text-to-speech chain.
- **Notes to the Guru:** lesson steps, gestures and performance beats are sent with `sendText` over Agora RTM as tagged messages (`[LESSON]`, `[GESTURE]`, `[PERFORMANCE]`). The Guru turns them into speech, and they are hidden from the chat panel. Gemini's input is set to audio **and** text so these notes reach the model.
- **Hindi:** on Gemini Live the Guru speaks proper Hindi, with a Hindi-only rule in its instructions and a Devanagari greeting.
- **No key, still runs:** without a Gemini key, the app falls back to the quickstart's Agora-managed speech-to-text → LLM → text-to-speech pipeline (in English).

### One lesson step, end to end

What happens when the Guru is teaching the thumb and you get it right:

```mermaid
sequenceDiagram
  autonumber
  actor You
  participant B as Browser (hand tracking)
  participant A as Agora (RTC + RTM + ConvoAI)
  participant G as Gemini Live

  You->>B: Tuck your thumb in, then stretch it out (twice)
  B->>B: Head string slackens, the puppet nods (local, no AI)
  B->>A: RTM text note: [LESSON] Step 4 of 7, the arm strings
  A->>G: Note + conversation so far
  G-->>A: Short spoken reply, in Hindi
  A-->>You: The Guru's voice over RTC
  A-->>B: Transcript + agent state over RTM
  Note over You,A: Talk over the Guru at any point:<br/>Agora's voice detection hears you and stops its speech
```

## Getting started

### Prerequisites

- [Node.js 22+](https://nodejs.org/en/download/) and [pnpm](https://pnpm.io/installation)
- An [Agora](https://console.agora.io) project with **Conversational AI** enabled (App ID and App Certificate)
- A [Google AI Studio](https://aistudio.google.com/apikey) API key for Gemini Live (optional, but needed for the Hindi Guru)
- A webcam and microphone. Use **Chrome** on `http://localhost:3000`, because browsers only allow camera and mic on secure or localhost origins.

### Run it

```bash
git clone https://github.com/anandwana001/kathputli-app.git
cd kathputli-app
pnpm install
cp env.local.example .env.local
```

Fill in `.env.local` (see below), then:

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000), press **Start the Show**, allow the camera and microphone, and raise both hands.

**Tip:** with the [Agora CLI](https://github.com/AgoraIO-Community/cli) you can write the Agora values for you: `agora login`, `agora project use <your-project>`, then `agora quickstart env write .`.

### Environment variables

| Variable | Required | What it is |
|---|---|---|
| `NEXT_PUBLIC_AGORA_APP_ID` | yes | Agora App ID |
| `NEXT_AGORA_APP_CERTIFICATE` | yes | Agora App Certificate (server-side only) |
| `NEXT_GEMINI_API_KEY` | for Gemini | Google AI Studio API key (server-side only). Without it, the cascade fallback is used. |
| `NEXT_GEMINI_MODEL` | no | Gemini Live model, default `gemini-3.1-flash-live-preview` |
| `NEXT_GEMINI_VOICE` | no | Gemini voice, default `Charon` |
| `NEXT_PUBLIC_MEDIAPIPE_WASM_URL`, `NEXT_PUBLIC_HAND_MODEL_URL` | no | Self-host the hand-tracking runtime and model (for offline booths). By default they load from jsDelivr and Google's model storage. |

Never commit `.env.local`. It is already in `.gitignore`.

## Commands

```bash
pnpm dev          # local dev server on :3000
pnpm build        # production build
pnpm start        # serve the production build (use this when recording demos)
pnpm run verify   # doctor + lint + typecheck + API contract checks + build
```

## Project map

| Path | What lives there |
|---|---|
| `app/api/invite-agent/route.ts` | Starts the Guru: Gemini Live MLLM config, Hindi instructions, cascade fallback |
| `lib/gemini-preflight.ts` | Checks the Gemini key and model with Google before starting the agent |
| `components/kathputli/ShowExperience.tsx` | The whole single-screen page: hands card, stage, lesson / showtime card, Guru panel |
| `components/kathputli/stage/`, `puppets/` | SVG stage, rigged Raja and Rani, takla and strings |
| `lib/hands/` | Hand tracking: landmarker, finger measures, calibration, string rig, gestures, overlay |
| `lib/show/lesson.ts`, `components/kathputli/useLesson.ts` | The Guru's 7-step kathputli school |
| `lib/show/performances.ts` | Choreography and narration beats for the automatic performances |
| `lib/show/send-stage-image.ts` | "Guru, what do you see?" stage snapshots |
| `components/ConversationComponent.tsx`, `LandingPage.tsx` | Agora RTC/RTM session lifecycle (from the quickstart) |
| `AGENTS.md`, `docs/ai/` | Deeper notes for contributors and coding agents |

## Stage vision

During a Gemini Live session, **"Guru, what do you see?"** captures the current SVG stage as a JPEG and previews it. `sendStageImage` sends the image as inline base64 over Agora RTM and waits up to 15 seconds for a matching image receipt, then asks Gemini to describe the snapshot in Hindi.
- **Size:** JPEG dimensions and quality adapt to keep the base64 under 28,000 characters, inside Agora Signaling's 32 KB message limit.
- **Voice trigger:** spoken questions like "What do you see?" or "Describe the stage" (and Hindi equivalents) also trigger a snapshot.
- **Privacy:** this sends a stage snapshot only on demand. Camera frames never leave the browser.

A receipt confirms Agora delivered the image, not that the model understood it, so check visual answers in a live session.

## Troubleshooting

- **The Guru never speaks, or you see "Conversation AI Engine Error".** Usually Google is rejecting the Gemini key or model. The app checks this before starting and shows the reason above the stage. Create a new key in Google AI Studio, or set `NEXT_GEMINI_MODEL` to a Live model your key can use.
- **"Camera blocked" or no hands tracked.** Allow camera access, open the app on `http://localhost:3000` in Chrome, use even lighting, and hold your hands about an arm's length from the camera, palms facing it.
- **A finger feels too sensitive or sluggish.** Open and close your hands a few times so the per-finger calibration learns your range, and watch that string's bar in the String guide.
- **Agent does not join, or no transcripts.** Run `agora project doctor --deep` to check credentials, the Conversational AI feature and the env binding.

## Built with

- **[Agora Conversational AI Engine](https://docs.agora.io/en/conversational-ai/overview/product-overview)**: the real-time platform under the whole experience. The live agent runs on the [`agora-agents`](https://www.npmjs.com/package/agora-agents) server SDK, with Agora RTC for voice, Agora RTM (Signaling) for data, and [`agora-agent-client-toolkit`](https://www.npmjs.com/package/agora-agent-client-toolkit) in the browser.
- [Google Gemini Live](https://docs.agora.io/en/conversational-ai/models/mllm/gemini) through Agora's MLLM pipeline
- [MediaPipe Hand Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker) (`@mediapipe/tasks-vision`)
- Next.js 16, React 19, Tailwind CSS
- Fonts: Rozha One, Yatra One and Baloo 2 (Google Fonts)

It is built on Agora's official [`agent-quickstart-nextjs`](https://github.com/AgoraIO-Conversational-AI/agent-quickstart-nextjs), which provides the session, token and transcript foundation.

## License

Released under the [MIT License](./LICENSE). Please keep the original quickstart's copyright notice when you reuse this code.
