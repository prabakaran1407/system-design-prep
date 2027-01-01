// Lesson 18: a small app to put behind mini-proxy.mjs. /slow never answers, to cause a 504.
// Run: node app.mjs 3001
import http from 'node:http';

const port = Number(process.argv[2] ?? 3001);
http.createServer((req, res) => {
  if (req.url === '/slow') return; // never answer
  res.end(`app on ${port}, client ${req.headers['x-forwarded-for']}\n`);
}).listen(port, () => console.log(`app on http://localhost:${port}`));
