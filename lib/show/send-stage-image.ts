import type { RTMClient } from 'agora-rtm';
import {
  AgoraVoiceAI, AgoraVoiceAIEvents, ChatMessageType, ChatMessagePriority,
  type MessageReceipt,
} from 'agora-agent-client-toolkit';

/** Wait for image delivery before asking about the snapshot. */
export async function sendStageImage(ai: AgoraVoiceAI, agentUID: string, dataUrl: string, rtm: RTMClient): Promise<void> {
  const base64 = dataUrl.split(',')[1];
  if (!base64 || base64.length > 28000) throw new Error('The stage image is too large to send. Please capture it again.');
  const uuid = crypto.randomUUID();
  await new Promise<void>((resolve, reject) => {
    const matches = (message: string) => {
      try { return JSON.parse(message).uuid === uuid; } catch { return false; }
    };
    const cleanup = () => {
      clearTimeout(timer);
      ai.off(AgoraVoiceAIEvents.MESSAGE_RECEIPT_UPDATED, receipt);
      ai.off(AgoraVoiceAIEvents.MESSAGE_ERROR, failure);
      rtm.removeEventListener('message', rawReceipt);
    };
    const receipt = (uid: string, value: MessageReceipt) => {
      if (uid !== agentUID || value.messageType !== ChatMessageType.IMAGE || !matches(value.message)) return;
      cleanup();
      const payload = JSON.parse(value.message);
      if (payload.success === false || payload.error) {
        reject(new Error(`Image rejected: ${payload.error?.message ?? payload.message ?? 'Image processing failed'}`));
      } else {
        resolve();
      }
    };
    const failure = (uid: string, value: { message: string }) => {
      if (uid !== agentUID || !matches(value.message)) return;
      cleanup();
      reject(new Error('The Guru could not receive this image. Please try again.'));
    };
    // Toolkit 2.10 drops message.info when turn_id is 0 or absent.
    // Observe the original signaling event too, while requiring the agent and UUID.
    const rawReceipt = (event: { publisher: string; message: string | Uint8Array }) => {
      if (String(event.publisher) !== agentUID) return;
      try {
        const raw = JSON.parse(typeof event.message === 'string' ? event.message : new TextDecoder().decode(event.message));
        const kind = raw.object ?? raw.event_type;
        if (kind !== 'message.info' && kind !== 'message.error') return;
        const payload = typeof raw.message === 'string' ? JSON.parse(raw.message) : raw.message;
        if (payload?.uuid !== uuid) return;
        cleanup();
        if (kind === 'message.error' || payload.success === false || payload.error) {
          reject(new Error(`Image rejected: ${payload.error?.message ?? payload.error ?? payload.message ?? 'Unknown image processing error'}`));
        } else {
          resolve();
        }
      } catch { /* Ignore unrelated or malformed signaling events. */ }
    };
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error('Agora accepted the send request but returned no image receipt. Gemini image delivery is unverified.')); 
    }, 15000);
    rtm.addEventListener('message', rawReceipt);
    ai.on(AgoraVoiceAIEvents.MESSAGE_RECEIPT_UPDATED, receipt);
    ai.on(AgoraVoiceAIEvents.MESSAGE_ERROR, failure);
    ai.sendImage(agentUID, {
      messageType: ChatMessageType.IMAGE, uuid, base64,
    }).catch((error: unknown) => {
      cleanup();
      reject(new Error(error instanceof Error ? `Could not send the stage image: ${error.message}` : 'Could not send the stage image. Please try again.')); 
    });
  });
  await ai.sendText(agentUID, {
    messageType: ChatMessageType.TEXT,
    priority: ChatMessagePriority.INTERRUPTED,
    responseInterruptable: true,
    text: 'Guru, what do you see in the stage snapshot I just shared? Describe the visible puppet positions and one other visible detail in two short Hindi sentences. Use the image, not earlier gesture notes; if you cannot access the image, say so honestly.',
  });
}
