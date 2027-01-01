// Lesson 10: HTTP by hand, with no HTTP library. For learning only.
// Run: node raw-http.mjs   then in another terminal: curl -i localhost:8080/orders/42
import net from 'node:net';

net.createServer((socket) => {
  socket.on('error', () => {});
  socket.once('data', (buf) => {
    const [head] = buf.toString().split('\r\n\r\n');
    const [requestLine, ...headers] = head.split('\r\n');
    const [method, path, version] = requestLine.split(' ');
    console.log({ method, path, version, headers });

    const body = JSON.stringify({ method, path });
    socket.end(
      'HTTP/1.1 200 OK\r\n' +
      'Content-Type: application/json\r\n' +
      `Content-Length: ${Buffer.byteLength(body)}\r\n` +
      'Connection: close\r\n' +
      '\r\n' + body,
    );
  });
}).listen(8080, () => console.log('listening on http://localhost:8080'));
