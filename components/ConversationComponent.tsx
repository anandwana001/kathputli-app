'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import AgoraRTC, {
  useRTCClient,
  useLocalMicrophoneTrack,
  useRemoteUsers,
  useClientEvent,
  useJoin,
  usePublish,
  RemoteUser,
  UID,
} from 'agora-rtc-react';
import {
  AgoraVoiceAI,
  AgoraVoiceAIEvents,
  AgentState,
  ChatMessagePriority,
  ChatMessageType,
  MessageSalStatus,
  TranscriptHelperMode,
  type TranscriptHelperItem,
  type UserTranscription,
  type AgentTranscription,
} from 'agora-agent-client-toolkit';
import type { AgentVisualizerState, IMessageListItem } from 'agora-agent-uikit';
import { sendStageImage } from '@/lib/show/send-stage-image';
import { DEFAULT_AGENT_UID } from '@/lib/agora';
import {
  getCurrentInProgressMessage,
  getMessageList,
  mapAgentVisualizerState,
  normalizeTimestampMs,
  normalizeTranscript,
} from '@/lib/conversation';
import {
  getConversationIssueSeverity,
  type ConnectionIssue,
} from './ConversationErrorCard';
import { ConnectionStatusPanel } from './ConnectionStatusPanel';
import type { QuickstartAgentMetric } from './QuickstartPipelineMetrics';
import type { ConversationComponentProps } from '@/types/conversation';
import type { GuruMessage, GuruStatus } from '@/lib/show/types';
import { ShowExperience } from './kathputli/ShowExperience';
import { GESTURE_PREFIX } from '@/lib/show/gesture-script';
import { LESSON_PREFIX } from '@/lib/show/lesson';
import { PERFORMANCE_PREFIX } from '@/lib/show/performances';
import { describeNote, useAgoraFeed } from '@/lib/show/agora-feed';
import { AgoraLiveStrip } from './kathputli/AgoraLive';

// Stage directions the app sends the Guru; they come back as user turns but are not chat.
const DIRECTION_PREFIXES = [GESTURE_PREFIX, LESSON_PREFIX, PERFORMANCE_PREFIX];

const GURU_STATUS: Record<AgentVisualizerState, GuruStatus> = {
  'not-joined': 'arriving',
  joining: 'arriving',
  ambient: 'live',
  listening: 'listening',
  analyzing: 'thinking',
  talking: 'speaking',
  disconnected: 'disconnected',
};

// Text the viewer typed or picked from a story chip, shown immediately. The agent
// echoes it back as a user transcript turn, at which point the local copy is dropped.
type LocalEcho = { id: string; text: string; at: number };

// Cap the displayed issues list to avoid overwhelming the UI during a cascade of errors.
const MAX_CONNECTION_ISSUES = 6;

type AgoraRtcWithParameters = typeof AgoraRTC & {
  setParameter?: (key: string, value: unknown) => void;
};

// Payload shape for signaling-level errors forwarded by the agent over RTM.
// The `module` field identifies which backend subsystem (LLM / ASR / TTS) raised the error.
type RtmMessageErrorPayload = {
  object: 'message.error';
  module?: string;
  code?: number;
  message?: string;
  send_ts?: number;
};

// Payload shape for SAL (Session Abstraction Layer) registration status messages.
// VP_REGISTER_FAIL and VP_REGISTER_DUPLICATE indicate RTM channel subscription problems.
type RtmSalStatusPayload = {
  object: 'message.sal_status';
  status?: string;
  timestamp?: number;
};

// Type guard for RTM signaling-level error payloads (object: 'message.error').
function isRtmMessageErrorPayload(
  value: unknown,
): value is RtmMessageErrorPayload {
  return (
    !!value &&
    typeof value === 'object' &&
    (value as { object?: unknown }).object === 'message.error'
  );
}

// Type guard for RTM SAL status payloads (object: 'message.sal_status').
function isRtmSalStatusPayload(value: unknown): value is RtmSalStatusPayload {
  return (
    !!value &&
    typeof value === 'object' &&
    (value as { object?: unknown }).object === 'message.sal_status'
  );
}

export default function ConversationComponent({
  agoraData,
  rtmClient,
  onTokenWillExpire,
  onEndConversation,
  agentJoinError,
}: ConversationComponentProps) {
  const client = useRTCClient();
  const remoteUsers = useRemoteUsers();
  const [isEnabled, setIsEnabled] = useState(true);
  const [isAgentConnected, setIsAgentConnected] = useState(false);
  const [isConnectionDetailsOpen, setIsConnectionDetailsOpen] = useState(false);

  // Tracks granular RTC connection state for the status dot.
  // Agora states: DISCONNECTED | CONNECTING | CONNECTED | DISCONNECTING | RECONNECTING
  const [connectionState, setConnectionState] = useState<string>('CONNECTING');
  const agentUID = String(DEFAULT_AGENT_UID);
  const [joinedUID, setJoinedUID] = useState<UID>(0);

  // Transcript + agent state — managed with AgoraVoiceAI (see effect below).
  const [rawTranscript, setRawTranscript] = useState<
    TranscriptHelperItem<Partial<UserTranscription | AgentTranscription>>[]
  >([]);
  const [agentState, setAgentState] = useState<AgentState | null>(null);
  const [agentMetrics, setAgentMetrics] = useState<QuickstartAgentMetric[]>([]);
  // What Agora is doing right now, shown in the Agora Live strip under the stage.
  const { feed: agoraFeed, log: logAgora } = useAgoraFeed();
  const lastAgentState = useRef<AgentState | null>(null);
  const [connectionIssues, setConnectionIssues] = useState<ConnectionIssue[]>(
    [],
  );
  const addConnectionIssue = useCallback((issue: ConnectionIssue) => {
    setConnectionIssues((prev) => {
      const isDuplicate = prev.some(
        (x) =>
          x.agentUserId === issue.agentUserId &&
          x.code === issue.code &&
          x.message === issue.message &&
          Math.abs(x.timestamp - issue.timestamp) < 1500,
      );
      if (isDuplicate) return prev;
      return [issue, ...prev].slice(0, MAX_CONNECTION_ISSUES);
    });
  }, []);

  // Auto-open details panel as soon as a new issue is recorded.
  useEffect(() => {
    if (connectionIssues.length > 0) {
      setIsConnectionDetailsOpen(true);
    }
  }, [connectionIssues.length]);

  // StrictMode guard: delay `useJoin`'s ready flag until after the fake-unmount
  // cycle completes. React StrictMode fires cleanup synchronously before any
  // setTimeout callback, so the first (fake) mount's timeout is always cancelled.
  // Only the real second mount's timeout fires, meaning useJoin joins exactly once.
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

  const { isConnected: joinSuccess } = useJoin(
    {
      appid: process.env.NEXT_PUBLIC_AGORA_APP_ID!,
      channel: agoraData.channel,
      token: agoraData.token,
      uid: parseInt(agoraData.uid, 10),
    },
    isReady,
  );

  // Create mic track only after the StrictMode fake-unmount cycle completes (isReady).
  // Passing `true` here creates two tracks in StrictMode — the first publishes, then
  // StrictMode cleanup closes it and the second takes over, causing a ~3s audio gap.
  // isReady uses the same setTimeout(fn,0) pattern as useJoin: StrictMode cleanup fires
  // synchronously before the timeout, so only the real second mount's timer fires.
  // Do NOT pass `isEnabled` — that ties track lifetime to mute state and breaks the Web Audio
  // graph inside MicButtonWithVisualizer. Mute uses track.setEnabled() only.
  const { localMicrophoneTrack } = useLocalMicrophoneTrack(isReady);

  // ENABLE_AUDIO_PTS is a module-level SDK parameter (not on the client instance).
  // It must be set before publishing audio for transcript timing to be accurate.
  useEffect(() => {
    if (!client) return;
    try {
      (AgoraRTC as AgoraRtcWithParameters).setParameter?.(
        'ENABLE_AUDIO_PTS',
        true,
      );
    } catch (error) {
      console.warn('Could not set ENABLE_AUDIO_PTS:', error);
    }
  }, [client]);

  // Track the auto-assigned RTC UID for token renewal and agent invite.
  useEffect(() => {
    if (joinSuccess && client) {
      const uid = client.uid;
      if (uid !== null && uid !== undefined) {
        setJoinedUID(uid);
      }
    }
  }, [joinSuccess, client]);

  // Initialize AgoraVoiceAI once the channel is joined.
  //
  // Gating on `isReady && joinSuccess` is critical for StrictMode safety:
  //   - `isReady` ensures we are past the initial fake-unmount cycle, so this
  //     effect only runs on the real mount (not the discarded fake one).
  //   - Once `isReady` is true, React does NOT double-invoke this effect for
  //     subsequent state changes (`joinSuccess` becoming true). That means
  //     AgoraVoiceAI.init() is called exactly once.
  useEffect(() => {
    if (!isReady || !joinSuccess) return;

    let cancelled = false;

    (async () => {
      try {
        const ai = await AgoraVoiceAI.init({
          rtcEngine: client,
          rtmEngine: rtmClient,
          renderMode: TranscriptHelperMode.TEXT,
          enableLog: true,
        });

        if (cancelled) {
          try {
            if (AgoraVoiceAI.getInstance() === ai) {
              // Tear down only the instance created by this effect run.
              ai.unsubscribe();
              ai.destroy();
            }
          } catch {}
          return;
        }

        ai.on(AgoraVoiceAIEvents.TRANSCRIPT_UPDATED, (t) => {
          setRawTranscript([...t]);
        });
        // Agent state drives the visualizer, independent of RTC audio presence.
        ai.on(AgoraVoiceAIEvents.AGENT_STATE_CHANGED, (_, event) => {
          setAgentState(event.state);
          if (event.state !== lastAgentState.current) {
            lastAgentState.current = event.state;
            const label: Partial<Record<AgentState, string>> = {
              listening: 'Guru is listening: Agora detects when you speak',
              thinking: 'Guru is thinking: the model is preparing a reply',
              speaking: 'Guru is speaking: voice streams back over Agora RTC',
            };
            const text = label[event.state];
            if (text) logAgora('agent', text);
          }
        });
        ai.on(AgoraVoiceAIEvents.AGENT_INTERRUPTED, () => {
          logAgora('agent', 'You interrupted the Guru: Agora stopped its speech to listen');
        });
        ai.on(AgoraVoiceAIEvents.AGENT_METRICS, (_, metrics) => {
          setAgentMetrics((prev) => [...prev, metrics].slice(-8));
        });
        ai.on(AgoraVoiceAIEvents.MESSAGE_ERROR, (agentUserId, error) => {
          addConnectionIssue({
            id: `${Date.now()}-${agentUserId}-message-error-${error.code}`,
            source: 'rtm',
            agentUserId,
            code: error.code,
            message: error.message,
            timestamp: normalizeTimestampMs(error.timestamp),
          });
        });
        // SAL status: capture raw RTM messages so message.sal_status surfaces even if higher-level events don't.
        ai.on(
          AgoraVoiceAIEvents.MESSAGE_SAL_STATUS,
          (agentUserId, salStatus) => {
            if (
              salStatus.status === MessageSalStatus.VP_REGISTER_FAIL ||
              salStatus.status === MessageSalStatus.VP_REGISTER_DUPLICATE
            ) {
              addConnectionIssue({
                id: `${Date.now()}-${agentUserId}-sal-${salStatus.status}`,
                source: 'rtm',
                agentUserId,
                code: salStatus.status,
                message: `SAL status: ${salStatus.status}`,
                timestamp: normalizeTimestampMs(salStatus.timestamp),
              });
            }
          },
        );
        // Agent error: capture raw RTM messages so message.error surfaces even if higher-level events don't.
        ai.on(AgoraVoiceAIEvents.AGENT_ERROR, (agentUserId, error) => {
          addConnectionIssue({
            id: `${Date.now()}-${agentUserId}-agent-error-${error.code}`,
            source: 'agent',
            agentUserId,
            code: error.code,
            message: `${error.type}: ${error.message}`,
            timestamp: normalizeTimestampMs(error.timestamp),
          });
        });
        // subscribeMessage binds the toolkit to both RTC stream messages and RTM payloads.
        ai.subscribeMessage(agoraData.channel);
      } catch (error) {
        if (!cancelled) {
          console.error('[AgoraVoiceAI] init failed:', error);
        }
      }
    })();

    return () => {
      cancelled = true;
      try {
        const ai = AgoraVoiceAI.getInstance();
        if (ai) {
          ai.unsubscribe();
          ai.destroy();
        }
      } catch {}
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReady, joinSuccess]);

  // Raw RTM parsing is kept as a fallback for signaling-level errors and SAL status.
  useEffect(() => {
    const handleRtmMessage = (event: {
      message: string | Uint8Array;
      publisher: string;
    }) => {
      const payloadText =
        typeof event.message === 'string'
          ? event.message
          : new TextDecoder().decode(event.message);

      let parsed: unknown;
      try {
        parsed = JSON.parse(payloadText);
      } catch {
        return;
      }

      if (isRtmMessageErrorPayload(parsed)) {
        const p = parsed;
        addConnectionIssue({
          id: `${Date.now()}-${event.publisher}-rtm-msg-error-${p.code ?? 'unknown'}`,
          source: 'rtm-signaling',
          agentUserId: event.publisher,
          code: p.code ?? 'unknown',
          message: `${p.module ?? 'unknown'}: ${p.message ?? 'Unknown signaling error'}`,
          timestamp: normalizeTimestampMs(p.send_ts ?? Date.now()),
        });
        return;
      }

      if (isRtmSalStatusPayload(parsed)) {
        const p = parsed;
        if (
          p.status === 'VP_REGISTER_FAIL' ||
          p.status === 'VP_REGISTER_DUPLICATE'
        ) {
          addConnectionIssue({
            id: `${Date.now()}-${event.publisher}-rtm-sal-${p.status}`,
            source: 'rtm-signaling',
            agentUserId: event.publisher,
            code: p.status,
            message: `SAL status: ${p.status}`,
            timestamp: normalizeTimestampMs(p.timestamp ?? Date.now()),
          });
        }
      }
    };

    rtmClient.addEventListener('message', handleRtmMessage);
    return () => {
      rtmClient.removeEventListener('message', handleRtmMessage);
    };
  }, [rtmClient, addConnectionIssue]);

  // The toolkit uses uid="0" for local user speech — remap to actual RTC UID
  // so the transcript panel renders user messages on the correct side.
  // Also normalize punctuation spacing for display when upstream text arrives compacted.
  const transcript = useMemo(() => {
    return normalizeTranscript(rawTranscript, String(client.uid));
  }, [rawTranscript, client.uid]);

  // Completed (END + INTERRUPTED) messages shown as history.
  // INTERRUPTED must be included — if the agent's first turn is cut off,
  // messageList stays empty and the first interrupted turn is never shown.
  const messageList = useMemo(() => getMessageList(transcript), [transcript]);

  const currentInProgressMessage = useMemo(() => {
    // The live partial turn renders separately from the completed history list.
    return getCurrentInProgressMessage(transcript);
  }, [transcript]);

  // Publish local mic once the track exists; usePublish waits for RTC connection.
  usePublish([localMicrophoneTrack]);

  useClientEvent(client, 'user-joined', (user) => {
    if (user.uid.toString() === agentUID) {
      setIsAgentConnected(true);
      logAgora('rtc', 'Guru joined your Agora RTC channel');
    }
  });

  useClientEvent(client, 'user-left', (user) => {
    if (user.uid.toString() === agentUID) setIsAgentConnected(false);
  });

  // Sync isAgentConnected with remoteUsers (covers cases where user-joined/left are missed)
  useEffect(() => {
    const isAgentInRemoteUsers = remoteUsers.some(
      (user) => user.uid.toString() === agentUID,
    );
    setIsAgentConnected(isAgentInRemoteUsers);
  }, [remoteUsers, agentUID]);

  useClientEvent(client, 'connection-state-change', (curState) => {
    setConnectionState(curState);
    logAgora('rtc', `Voice channel ${curState.toLowerCase()}`);
  });

  // Log the agent start once (StrictMode runs effects twice in dev), and the mic once it streams.
  const loggedStart = useRef(false);
  useEffect(() => {
    if (loggedStart.current) return;
    loggedStart.current = true;
    logAgora(
      'convoai',
      agoraData.agentId
        ? agoraData.pipeline === 'gemini-live'
          ? 'Agora Conversational AI started the Guru on Gemini Live (one REST call)'
          : 'Agora Conversational AI started the Guru (STT → LLM → TTS)'
        : 'Agora Conversational AI could not start the Guru',
    );
  }, [agoraData.agentId, agoraData.pipeline, logAgora]);
  const loggedMic = useRef(false);
  useEffect(() => {
    if (!localMicrophoneTrack || loggedMic.current) return;
    loggedMic.current = true;
    logAgora('rtc', 'Your mic is streaming to the Guru over Agora RTC');
  }, [localMicrophoneTrack, logAgora]);

  const connectionSeverity = useMemo<'normal' | 'warning' | 'error'>(() => {
    // RTC transport problems take precedence; otherwise derive severity from captured issues.
    if (
      connectionState === 'DISCONNECTED' ||
      connectionState === 'DISCONNECTING'
    ) {
      return 'error';
    }
    if (
      connectionState === 'CONNECTING' ||
      connectionState === 'RECONNECTING'
    ) {
      return 'warning';
    }
    if (connectionIssues.length === 0) {
      return 'normal';
    }
    return connectionIssues.some(
      (issue) => getConversationIssueSeverity(issue) === 'error',
    )
      ? 'error'
      : 'warning';
  }, [connectionState, connectionIssues]);

  const visualizerState = useMemo(
    () =>
      mapAgentVisualizerState(agentState, isAgentConnected, connectionState),
    [agentState, isAgentConnected, connectionState],
  );

  /**
   * Mute/unmute via track.setEnabled() only — usePublish owns publish state.
   * If we also unpublish in the toggle, usePublish and the button fight each other
   * and break the MicButtonWithVisualizer Web Audio graph.
   */
  const handleMicToggle = useCallback(async () => {
    const next = !isEnabled;
    const track = localMicrophoneTrack;
    if (!track) {
      setIsEnabled(next);
      return;
    }
    try {
      await track.setEnabled(next);
      setIsEnabled(next);
    } catch (error) {
      console.error('Failed to toggle microphone:', error);
    }
  }, [isEnabled, localMicrophoneTrack]);

  const handleTokenWillExpire = useCallback(async () => {
    if (!onTokenWillExpire || !joinedUID) return;
    try {
      // RTC and RTM renew independently, but the quickstart fetches both in one request.
      const { rtcToken, rtmToken } = await onTokenWillExpire(
        joinedUID.toString(),
      );
      await client?.renewToken(rtcToken);
      await rtmClient.renewToken(rtmToken);
    } catch (error) {
      console.error('Failed to renew Agora token:', error);
    }
  }, [client, onTokenWillExpire, joinedUID, rtmClient]);

  useClientEvent(client, 'token-privilege-will-expire', handleTokenWillExpire);

  const handleEndConversation = useCallback(async () => {
    onEndConversation();
  }, [onEndConversation]);

  const [localEchoes, setLocalEchoes] = useState<LocalEcho[]>([]);

  const handleSendText = useCallback(
    (text: string) => {
      let ai: AgoraVoiceAI;
      try {
        ai = AgoraVoiceAI.getInstance();
      } catch {
        console.warn('[AgoraVoiceAI] not ready; dropping message');
        return;
      }
      setLocalEchoes((prev) => [
        ...prev,
        { id: `local-${Date.now()}`, text, at: Date.now() },
      ]);
      ai.sendText(agentUID, {
        messageType: ChatMessageType.TEXT,
        priority: ChatMessagePriority.INTERRUPTED,
        responseInterruptable: true,
        text,
      })
        .then(() => logAgora('rtm-out', 'Your typed message → Guru over Agora RTM'))
        .catch((error) => console.error('Failed to send text to agent:', error));
    },
    [agentUID, logAgora],
  );

  // Gesture and lesson notes queue behind whatever the Guru is saying instead of cutting it off.
  const sendDirection = useCallback(
    (note: string) => {
      let ai: AgoraVoiceAI;
      try {
        ai = AgoraVoiceAI.getInstance();
      } catch {
        return;
      }
      ai.sendText(agentUID, {
        messageType: ChatMessageType.TEXT,
        priority: ChatMessagePriority.APPEND,
        responseInterruptable: true,
        text: note,
      })
        .then(() => logAgora('rtm-out', describeNote(note)))
        .catch((error) => console.error('Failed to send stage direction to agent:', error));
    },
    [agentUID, logAgora],
  );

  // Transcript turns plus local echoes, in time order, shaped for the Guru panel.
  const guruMessages = useMemo<GuruMessage[]>(() => {
    const fromTurn = (m: IMessageListItem, pending = false) => ({
      id: `${m.turn_id}-${m.uid}`,
      from: String(m.uid) === agentUID ? ('guru' as const) : ('you' as const),
      text: m.text,
      pending,
      at: m.createdAt ?? Number.MAX_SAFE_INTEGER,
    });
    // Gesture, lesson and performance notes come back as user turns; they are stage directions, not chat.
    const isChat = (m: IMessageListItem) => {
      const text = m.text.trimStart();
      return text !== '' && !DIRECTION_PREFIXES.some((prefix) => text.startsWith(prefix));
    };
    const turns = messageList.filter(isChat).map((m) => fromTurn(m));
    const echoed = new Set(
      turns.filter((t) => t.from === 'you').map((t) => t.text.trim()),
    );
    const items = [
      ...turns,
      ...localEchoes
        .filter((e) => !echoed.has(e.text.trim()))
        .map((e) => ({ id: e.id, from: 'you' as const, text: e.text, pending: false, at: e.at })),
    ].sort((a, b) => a.at - b.at);
    if (currentInProgressMessage && isChat(currentInProgressMessage)) {
      items.push(fromTurn(currentInProgressMessage, true));
    }
    return items.map(({ id, from, text, pending }) => ({ id, from, text, pending }));
  }, [messageList, currentInProgressMessage, localEchoes, agentUID]);

  // Each finished Guru line arrives as a transcript over Agora RTM.
  const guruTurns = useMemo(
    () => guruMessages.filter((m) => m.from === 'guru' && !m.pending).length,
    [guruMessages],
  );
  const loggedTurns = useRef(0);
  useEffect(() => {
    while (loggedTurns.current < guruTurns) {
      loggedTurns.current++;
      logAgora('rtm-in', 'Guru transcript received over Agora RTM');
    }
  }, [guruTurns, logAgora]);

  // The puppeteer plus every other human in the channel (the agent is not a viewer).
  const viewers =
    1 + remoteUsers.filter((user) => user.uid.toString() !== agentUID).length;

  return (
    <ShowExperience
      session={{
        status: GURU_STATUS[visualizerState] ?? 'live',
        agentConnected: isAgentConnected,
        messages: guruMessages,
        micEnabled: isEnabled,
        onToggleMic: handleMicToggle,
        onSendText: handleSendText,
        onSeeStage:
          agoraData.pipeline === 'gemini-live'
            ? async (image) => {
                logAgora('rtm-out', 'Stage snapshot (image) → Guru over Agora RTM');
                await sendStageImage(AgoraVoiceAI.getInstance(), agentUID, image, rtmClient);
                logAgora('rtm-in', 'Agora confirmed the image reached the Guru');
              }
            : undefined,
        onGesture: sendDirection,
        onCoach: sendDirection,
        onEnd: handleEndConversation,
        viewers,
      }}
      notice={
        agentJoinError
          ? `The Guru could not join this show: ${agentJoinError}`
          : null
      }
      diagnostics={
        <AgoraLiveStrip
          feed={agoraFeed}
          connectionState={connectionState}
          status={GURU_STATUS[visualizerState] ?? 'live'}
          metrics={agentMetrics}
          pipeline={agoraData.pipeline}
          issues={
            <ConnectionStatusPanel
              connectionState={connectionState}
              connectionSeverity={connectionSeverity}
              connectionIssues={connectionIssues}
              isOpen={isConnectionDetailsOpen}
              onToggle={() => setIsConnectionDetailsOpen((open) => !open)}
            />
          }
        />
      }
    >
      {/* Remote users must stay mounted so the agent's audio track plays. */}
      {remoteUsers.map((user) => (
        <div key={user.uid} className="hidden">
          <RemoteUser user={user} />
        </div>
      ))}
    </ShowExperience>
  );
}
