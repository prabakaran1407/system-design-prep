// Lesson 15: check a site's certificate and days left. Run it daily and alert when low.
// Run: node cert-check.mjs example.com
import tls from 'node:tls';

const host = process.argv[2] ?? 'example.com';
const socket = tls.connect(
  { host, port: 443, servername: host, ALPNProtocols: ['h2', 'http/1.1'] },
  () => {
    const cert = socket.getPeerCertificate();
    console.log({
      protocol: socket.getProtocol(),
      cipher: socket.getCipher().name,
      alpn: socket.alpnProtocol,
      issuer: cert.issuer.O,
      daysLeft: Math.floor((Date.parse(cert.valid_to) - Date.now()) / 864e5),
    });
    socket.end();
  },
);
socket.setTimeout(5000, () => socket.destroy(new Error('timeout')));
socket.on('error', (err) => {
  console.error(host, err.code ?? err.message);
  process.exitCode = 1;
});
