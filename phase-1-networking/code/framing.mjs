// Lesson 8: TCP is a stream, so messages must be framed. Here: one JSON per line.
// Run: node framing.mjs
import net from 'node:net';

const server = net.createServer((socket) => {
  let buffer = '';
  socket.setEncoding('utf8');
  socket.on('data', (chunk) => {
    console.log('raw chunk:', JSON.stringify(chunk));
    buffer += chunk;
    let i;
    while ((i = buffer.indexOf('\n')) !== -1) {
      console.log('message:', JSON.parse(buffer.slice(0, i)));
      buffer = buffer.slice(i + 1);
    }
  });
  socket.on('end', () => server.close());
});

server.listen(4000, () => {
  const client = net.connect(4000);
  client.write('{"id":1}\n');
  client.write('{"id":2}\n{"id"');
  setTimeout(() => client.end(':3}\n'), 50);
});
