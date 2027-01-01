// Lesson 20: throughput and percentiles. Test only systems you own.
// Run: node load.mjs http://localhost:3000/health 2000 50
const [url, total = '2000', concurrency = '50'] = process.argv.slice(2);
if (!url) { console.error('usage: node load.mjs <url> [total] [concurrency]'); process.exit(1); }
const times = [];
let started = 0;

async function worker() {
  while (started++ < Number(total)) {
    const t0 = performance.now();
    const res = await fetch(url);
    await res.arrayBuffer();
    times.push(performance.now() - t0);
  }
}

const t0 = performance.now();
await Promise.all(Array.from({ length: Number(concurrency) }, worker));
const seconds = (performance.now() - t0) / 1000;

times.sort((a, b) => a - b);
const p = (q) => Math.round(times[Math.ceil(q * times.length) - 1]);
console.log({
  requestsPerSecond: Math.round(times.length / seconds),
  average: Math.round(times.reduce((a, b) => a + b, 0) / times.length),
  p50: p(0.5), p95: p(0.95), p99: p(0.99),
});
