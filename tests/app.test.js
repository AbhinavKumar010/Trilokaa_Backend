import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import app from '../app.js';

let server;
let baseUrl;

before(async () => {
  server = app.listen(0);
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test('health endpoint reports unavailable while MongoDB is disconnected', async () => {
  const response = await fetch(`${baseUrl}/api/health`);
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), {
    status: 'unavailable',
    database: 'disconnected',
  });
});

test('unknown API routes return a JSON 404 response', async () => {
  const response = await fetch(`${baseUrl}/api/does-not-exist`);
  assert.equal(response.status, 404);
  assert.match(response.headers.get('content-type'), /application\/json/);
  assert.deepEqual(await response.json(), { message: 'API endpoint not found' });
});

test('JSON APIs reject non-object request bodies with a clear 400 response', async () => {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '[]',
  });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    message: 'Request body must be a JSON object',
  });
});

test('channel management remains authentication-protected', async () => {
  const response = await fetch(`${baseUrl}/api/channels`);
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), {
    message: 'Authentication required',
  });
});
