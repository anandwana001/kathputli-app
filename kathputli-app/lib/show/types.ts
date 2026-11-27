export type GuruStatus =
  | 'offline' // pre-show, no agent
  | 'arriving' // agent starting / RTC joining
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'live' // connected and idle
  | 'disconnected';

export type GuruMessage = {
  id: string;
  from: 'guru' | 'you';
  text: string;
  pending?: boolean;
};

/** Everything the show UI needs from a running agent session. */
export type LiveShowSession = {
  status: GuruStatus;
  agentConnected: boolean;
  messages: GuruMessage[];
  micEnabled: boolean;
  onToggleMic: () => void;
  onSendText: (text: string) => void;
  /** Quietly tells the Guru what the puppets just did (not shown in the chat). */
  onGesture?: (note: string) => void;
  /** Asks the Guru to teach / react during the kathputli lesson (not shown in the chat). */
  onCoach?: (note: string) => void;
  /** Resolves after image receipt and the visual question have been sent. */
  onSeeStage?: (dataUrl: string) => Promise<void>;
  onEnd: () => void;
  viewers: number;
};
