// Lesson 17: a WebSocket chat that works with many server copies, using Redis Pub/Sub.
// Needs Redis on localhost:6379 (or set REDIS_URL).
// Run two copies: PORT=8082 node chat.mjs   and   PORT=8083 node chat.mjs
import { WebSocketServer, WebSocket } from 'ws';
import { createClient } from 'redis';

const pub = createClient({ url: process.env.REDIS_URL });
const sub = pub.duplicate(); // a subscribed connection is dedicated to that job
pub.on('error', console.error);
sub.on('error', console.error);
await Promise.all([pub.connect(), sub.connect()]);

const wss = new WebSocketServer({
  port: Number(process.env.PORT ?? 8082),
  maxPayload: 64 * 1024, // refuse huge messages
});

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
  ws.on('error', console.error);
  ws.on('message', (data) => {
    // Real app: authenticate, validate and save to the database first
    pub.publish('room:1', data.toString()).catch(console.error);
  });
});

await sub.subscribe('room:1', (message) => {
  for (const ws of wss.clients) {
    if (ws.readyState !== WebSocket.OPEN) continue;
    if (ws.bufferedAmount > 1_000_000) { ws.terminate(); continue; } // too slow
    ws.send(message);
  }
});

// Remove connections that died without saying goodbye
const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) { ws.terminate(); continue; }
    ws.isAlive = false;
    ws.ping();
  }
}, 30_000);
wss.on('close', () => clearInterval(heartbeat));
