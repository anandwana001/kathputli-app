import assert from 'node:assert/strict';
import { sendStageImage } from '../lib/show/send-stage-image';
import type { AgoraVoiceAI } from 'agora-agent-client-toolkit';
import type { RTMClient } from 'agora-rtm';

async function check(rejected: boolean) {
  const handlers = new Set<(event: unknown) => void>();
  let questions = 0;
  const rtm = {
    addEventListener: (_: string, cb: (event: unknown) => void) => handlers.add(cb),
    removeEventListener: (_: string, cb: (event: unknown) => void) => handlers.delete(cb),
  };
  const ai = {
    on() {}, off() {},
    async sendImage(_: string, image: { uuid: string }) {
      const event = { publisher: '123', message: JSON.stringify({
        object: rejected ? 'message.error' : 'message.info',
        module: 'context', turn_id: 0,
        message: JSON.stringify({ uuid: image.uuid, success: !rejected, ...(rejected ? { error: { message: 'Unsupported input' } } : {}) }),
      }) };
      // Wrong publishers must not complete delivery.
      for (const cb of handlers) cb({ ...event, publisher: 'other' });
      assert.equal(handlers.size, 1);
      for (const cb of handlers) cb(event);
    },
    async sendText() { questions++; },
  };
  const pending = sendStageImage(ai as unknown as AgoraVoiceAI, '123', 'data:image/jpeg;base64,AAAA', rtm as unknown as RTMClient);
  if (rejected) await assert.rejects(pending, /Unsupported input/);
  else await pending;
  assert.equal(questions, rejected ? 0 : 1);
  assert.equal(handlers.size, 0);
}
(async () => {
  await check(false);
  await check(true);
  console.log('Zero-turn receipt, agent matching, rejection and listener cleanup checks passed');
})();
