'use strict';

const assert = require('node:assert/strict');
const { EmbeddedHostServer, DirectClientConnection } = require('../electron/host-server');

async function run() {
  console.log('--- Running Stitch & Spark multiplayer host/client integration test ---');

  const hostEvents = [];
  const clientEvents = [];
  const server = new EmbeddedHostServer({
    onEvent: (evt) => hostEvents.push(evt),
  });

  const info = await server.start(0); // Bind ephemeral free port
  assert.equal(info.running, true, 'Host server should start cleanly');
  assert.ok(info.port > 0, 'Host server should bind a valid port');
  assert.equal(typeof info.roomToken, 'string');

  const client = new DirectClientConnection((evt) => clientEvents.push(evt));
  const res = await client.connect('127.0.0.1', info.port);
  assert.equal(res.connected, true, 'Client should connect directly to host WebSocket');

  // Handshake hello
  client.send({ type: 'hello', name: 'TestFriend', role: 'spark' });
  await new Promise((r) => setTimeout(r, 80));

  const welcomed = clientEvents.some((e) => e.kind === 'message' && e.data?.type === 'server_welcome');
  assert.equal(welcomed, true, 'Client should receive server_welcome packet');

  const hostSawHello = hostEvents.some((e) => e.kind === 'message' && e.data?.type === 'hello');
  assert.equal(hostSawHello, true, 'Host should receive friend hello handshake');

  // Lobby sync & chapter launch
  const sentLobby = server.broadcast({ type: 'lobby_update', chapterId: 'ch2', hostRole: 'stitch' });
  assert.equal(sentLobby, 1, 'Host broadcast should deliver to 1 connected client');
  server.broadcast({ type: 'start_chapter', chapterId: 'ch2' });
  await new Promise((r) => setTimeout(r, 60));

  assert.ok(
    clientEvents.some((e) => e.kind === 'message' && e.data?.type === 'start_chapter' && e.data.chapterId === 'ch2'),
    'Client should receive chapter launch command'
  );

  // Bidirectional state relay check
  client.send({ type: 'client_state', role: 'spark', body: { x: 4.2, y: 1.5, z: -8.0 } });
  server.broadcast({ type: 'world_state', hostBody: { x: -2.0, y: 1.0, z: -6.0 } });
  await new Promise((r) => setTimeout(r, 60));

  assert.ok(
    hostEvents.some((e) => e.kind === 'message' && e.data?.type === 'client_state' && e.data.body.x === 4.2),
    'Host should receive 30Hz client predicted coordinates'
  );
  assert.ok(
    clientEvents.some((e) => e.kind === 'message' && e.data?.type === 'world_state' && e.data.hostBody.x === -2.0),
    'Client should receive host world_state snapshot'
  );

  client.disconnect();
  await server.stop();
  console.log('PASS: EmbeddedHostServer <-> DirectClientConnection handshake, lobby sync, and state relay');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
