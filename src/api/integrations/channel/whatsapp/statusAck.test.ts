import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import type { BinaryNode } from 'baileys';

import { registerStatusAck } from './statusAck';

const montar = () => {
  const ws = new EventEmitter();
  const enviados: BinaryNode[] = [];
  registerStatusAck({ ws, sendNode: async (node) => void enviados.push(node) }, () => undefined);
  return { ws, enviados };
};

test('acks a <status> stanza with class status and no error code', () => {
  const { ws, enviados } = montar();
  ws.emit('CB:status', {
    tag: 'status',
    attrs: { id: '3A20ABC', from: 'status@broadcast', type: 'media', participant: '5511999999999@s.whatsapp.net' },
    content: [],
  });

  assert.deepEqual(enviados, [
    {
      tag: 'ack',
      attrs: {
        id: '3A20ABC',
        to: 'status@broadcast',
        class: 'status',
        type: 'media',
        participant: '5511999999999@s.whatsapp.net',
      },
    },
  ]);
});

test('keeps recipient and omits absent attributes', () => {
  const { ws, enviados } = montar();
  ws.emit('CB:status', { tag: 'status', attrs: { id: 'X1', from: 'status@broadcast', recipient: 'r@lid' } });

  assert.deepEqual(enviados[0].attrs, { id: 'X1', to: 'status@broadcast', class: 'status', recipient: 'r@lid' });
  assert.equal('error' in enviados[0].attrs, false);
});

test('the Baileys service registers the status ack on every new socket', () => {
  // Building BaileysStartupService needs Prisma, cache and config; reading its
  // source is the cheap guard against the call being dropped from createClient.
  const source = readFileSync(join(__dirname, 'whatsapp.baileys.service.ts'), 'utf8');
  const socket = source.indexOf('this.client = makeWASocket(socketConfig);');
  const registro = source.indexOf('registerStatusAck(this.client,');

  assert.ok(socket > 0, 'makeWASocket call not found');
  assert.ok(registro > socket, 'registerStatusAck must run right after makeWASocket');
});
