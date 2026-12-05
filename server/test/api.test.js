import test from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
const { app } = await import('../src/index.js');

test('API local responde health, clientes e materiais em JSON', async (context) => {
  const server = app.listen(0);
  context.after(() => server.close());
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();

  const healthResponse = await fetch(`http://127.0.0.1:${port}/api/health`);
  const health = await healthResponse.json();
  assert.equal(healthResponse.status, 200);
  assert.equal(health.database, 'local-json');
  assert.equal(health.authRequired, false);

  const clientsResponse = await fetch(`http://127.0.0.1:${port}/api/clients`);
  const clients = await clientsResponse.json();
  assert.equal(clientsResponse.status, 200);
  assert.ok(Array.isArray(clients));

  const month = new Date().toISOString().slice(0, 7);
  const postsResponse = await fetch(`http://127.0.0.1:${port}/api/posts?month=${month}`);
  const posts = await postsResponse.json();
  assert.equal(postsResponse.status, 200);
  assert.ok(Array.isArray(posts));
});
