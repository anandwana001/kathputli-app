'use client';

import { useCallback, useState } from 'react';

// A small, human-readable log of what Agora is doing during a show, so the
// real-time layer is visible instead of hidden plumbing. Only real events are
// logged: RTC connection changes, RTM signals to and from the Guru, the agent's
// turn-taking, interruptions and delivery receipts.

export type AgoraChannel = 'convoai' | 'rtc' | 'rtm-out' | 'rtm-in' | 'agent';

export type AgoraFeedItem = { id: number; at: number; channel: AgoraChannel; text: string };

export type AgoraFeed = {
  items: AgoraFeedItem[];
  /** RTM signals the browser sent to the Guru (notes, typed text, images). */
  sent: number;
  /** RTM signals received back (Guru transcripts, receipts). */
  received: number;
};

const MAX_ITEMS = 40;
let nextId = 0;

export function useAgoraFeed() {
  const [feed, setFeed] = useState<AgoraFeed>({ items: [], sent: 0, received: 0 });

  const log = useCallback((channel: AgoraChannel, text: string) => {
    setFeed((prev) => ({
      items: [{ id: nextId++, at: Date.now(), channel, text }, ...prev.items].slice(0, MAX_ITEMS),
      sent: prev.sent + (channel === 'rtm-out' ? 1 : 0),
      received: prev.received + (channel === 'rtm-in' ? 1 : 0),
    }));
  }, []);

  return { feed, log };
}

/** "[LESSON] Step 3 of 7: Thumb → head. …" → "Lesson · Step 3 of 7: Thumb → head" */
export function describeNote(note: string): string {
  const match = note.match(/^\[(\w+)\]\s*([\s\S]*)$/);
  const [, tag, body] = match ?? [null, 'Text', note];
  const label = tag.charAt(0) + tag.slice(1).toLowerCase();
  const firstSentence = body.split(/[.!?]\s/)[0] ?? body;
  const short = firstSentence.length > 70 ? `${firstSentence.slice(0, 67)}…` : firstSentence;
  return `${label} note · ${short}`;
}
