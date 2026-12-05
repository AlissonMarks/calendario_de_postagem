import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeed } from '../src/seed.js';

test('seed relaciona materiais a clientes existentes', () => {
  const data = createSeed();
  const clientIds = new Set(data.clients.map((client) => client.id));
  assert.ok(data.posts.length >= 6);
  assert.ok(data.posts.every((post) => clientIds.has(post.clientId)));
});

test('seed usa o mês atual e versões ordenadas', () => {
  const data = createSeed();
  const now = new Date();
  const prefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  assert.ok(data.posts.every((post) => post.scheduledDate.startsWith(prefix)));
  assert.ok(data.posts.every((post) => post.versions.every((version, index) => version.number === index + 1)));
});
