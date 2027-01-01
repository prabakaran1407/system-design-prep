// Lesson 19: a forward proxy with an allowlist for HTTPS. For learning, not production.
// Run: node egress-proxy.mjs
// Test: curl -x http://127.0.0.1:3128 -I https://example.com     (allowed)
//       curl -x http://127.0.0.1:3128 -I https://wikipedia.org   (403)
import http from 'node:http';
import net from 'node:net';

const allowed = new Set(['example.com:443', 'api.stripe.com:443']);
const proxy = http.createServer((req, res) => res.writeHead(405).end());

proxy.on('connect', (req, client, head) => {
  client.on('error', () => {});
  if (!allowed.has(req.url)) {
    console.log('DENY', req.url);
    return client.end('HTTP/1.1 403 Forbidden\r\n\r\n');
  }
  console.log('ALLOW', req.url);
  const [host, port] = req.url.split(':');
  const upstream = net.connect(Number(port), host, () => {
    client.write('HTTP/1.1 200 Connection Established\r\n\r\n');
    upstream.write(head);
    upstream.pipe(client).pipe(upstream);
  });
  upstream.on('error', () => client.destroy());
});

proxy.listen(3128, '127.0.0.1', () => console.log('egress proxy on 127.0.0.1:3128'));
