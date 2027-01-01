// Lesson 9: a cold request pays for DNS, TCP and TLS. A warm one reuses the connection.
// Run: node reuse.mjs https://example.com/
import https from 'node:https';

const url = process.argv[2] ?? 'https://example.com/';
const agent = new https.Agent({ keepAlive: true, maxSockets: 50 });

function timed(target) {
  return new Promise((resolve, reject) => {
    const start = performance.now();
    const t = {};
    const mark = (name) => { t[name] = Math.round(performance.now() - start); };

    const req = https.get(target, { agent }, (res) => {
      mark('firstByte');
      res.resume();
      res.on('end', () => resolve({ reused: req.reusedSocket, ...t }));
    });
    req.on('socket', (s) => {
      if (!s.connecting) return; // already open, nothing to set up
      s.once('lookup', () => mark('dns'));
      s.once('connect', () => mark('tcp'));
      s.once('secureConnect', () => mark('tls'));
    });
    req.on('error', reject);
  });
}

console.log('cold', await timed(url)); // milliseconds since start
console.log('warm', await timed(url));
agent.destroy();
