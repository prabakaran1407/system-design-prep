// Lesson 18: a tiny reverse proxy, round robin over two apps. Shows where 502 and 504 come from.
// Run: node app.mjs 3001 & node app.mjs 3002 & node mini-proxy.mjs   then: curl localhost:8081/
import http from 'node:http';

const ports = [3001, 3002];
let next = 0;
const agent = new http.Agent({ keepAlive: true });

http.createServer((req, res) => {
  const port = ports[next++ % ports.length];
  let timedOut = false;

  const upstream = http.request({
    host: '127.0.0.1', port, agent, method: req.method, path: req.url, timeout: 5000,
    headers: {
      ...req.headers,
      'x-forwarded-for': req.socket.remoteAddress,
      'x-forwarded-proto': 'http',
    },
  }, (up) => {
    res.writeHead(up.statusCode, up.headers);
    up.pipe(res);
  });

  upstream.on('timeout', () => { timedOut = true; upstream.destroy(new Error('timeout')); });
  upstream.on('error', () => {
    if (res.headersSent) return res.destroy(); // too late to change the status
    if (timedOut) res.writeHead(504).end('Gateway Timeout');
    else res.writeHead(502).end('Bad Gateway');
  });
  res.on('close', () => { if (!res.writableFinished) upstream.destroy(); });
  req.pipe(upstream);
}).listen(8081, () => console.log('proxy on http://localhost:8081'));
