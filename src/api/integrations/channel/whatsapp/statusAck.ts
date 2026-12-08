import type { BinaryNode } from 'baileys';

/**
 * WhatsApp started delivering contacts' status updates (stories) as a top-level
 * `<status>` stanza instead of `<message from="status@broadcast">`. Baileys
 * 7.0.0-rc.9 registers no handler for it, so the stanza is never acked: the
 * server stops delivering every live message and receipt queued behind it and,
 * 50 minutes later, closes the stream with `<ack class="status">` as the reason.
 * On reconnect it redelivers the same pending stanza and the loop repeats.
 *
 * The ack carries no error code on purpose: a NACK keeps the stanza pending on
 * the server. Baileys v7.0.1 routes `<status>` through the ignore-JID fast path,
 * which NACKs it when `readStatus` is off, so upgrading alone would not stop the
 * loop here. See WhiskeySockets/Baileys#2858.
 */
export const buildStatusAck = (node: BinaryNode): BinaryNode => {
  const { id, from, type, participant, recipient } = node.attrs;
  const attrs: Record<string, string> = { id, to: from, class: 'status' };
  if (type) attrs.type = type;
  if (participant) attrs.participant = participant;
  if (recipient) attrs.recipient = recipient;
  return { tag: 'ack', attrs };
};

interface StatusAckClient {
  ws: { on: (event: string, listener: (node: BinaryNode) => void) => unknown };
  sendNode: (node: BinaryNode) => Promise<void>;
}

export const registerStatusAck = (client: StatusAckClient, onError: (error: unknown) => void): void => {
  client.ws.on('CB:status', (node: BinaryNode) => {
    client.sendNode(buildStatusAck(node)).catch(onError);
  });
};
