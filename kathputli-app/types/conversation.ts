import type { RTMClient } from 'agora-rtm';

export interface AgoraTokenData {
  token: string;
  uid: string;
  channel: string;
  agentId?: string;
  pipeline?: AgentPipeline;
}

export interface ClientStartRequest {
  requester_id: string;
  channel_name: string;
}

export interface StopConversationRequest {
  agent_id: string;
}

/** 'gemini-live': one speech-to-speech model; 'cascade': STT → LLM → TTS. */
export type AgentPipeline = 'gemini-live' | 'cascade';

export interface AgentResponse {
  agent_id: string;
  create_ts: number;
  state: string;
  pipeline?: AgentPipeline;
}

export interface AgoraRenewalTokens {
  rtcToken: string;
  rtmToken: string;
}

export interface ConversationComponentProps {
  agoraData: AgoraTokenData;
  rtmClient: RTMClient;
  onTokenWillExpire: (uid: string) => Promise<AgoraRenewalTokens>;
  onEndConversation: () => void;
  /** The invite route failed; the session still renders so the viewer can retry or leave. */
  agentJoinError?: string | null;
}
