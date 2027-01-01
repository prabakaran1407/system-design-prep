# Proxies and performance

A proxy is a middleman. A reverse proxy works for the server, a forward proxy works for the client. Every one you add buys control and costs a hop, so you also need to measure what a hop costs.

## Lesson 18. Reverse proxy

**The question:** You now run two copies of your app. Asha types one address. Who decides which copy answers her?

### Step 1. The hotel reception

Hotel guests do not phone the kitchen or the cleaner. They call reception. Reception knows who is on duty, passes on the request and brings back the answer.

> **New words: proxy and reverse proxy.** A proxy is a middleman for network traffic. A reverse proxy is a middleman that stands in front of **your servers** and speaks for them.

Asha thinks she is talking to your app. She is really talking to reception.

You have met one already. The **load balancer** from earlier lessons is a kind of reverse proxy.

### Step 2. What reception does for you

Without it, every app would need all of this inside its own code:

- Open the locked box of HTTPS (Lesson 14).
- Share the requests between copies.
- Stop someone who sends too many requests. This is **rate limiting**.
- Skip a copy that is broken.

Reception does these jobs once, for all your apps.

### Step 3. Watch it work

There are two separate conversations: Asha with the proxy, and the proxy with your app.

![Reverse proxy ending TLS and retrying on a second app after the first refuses](images/reverse-proxy.png)

Look at the middle. App 1 does not answer, so the proxy tries App 2. Asha sees only "200 OK". She never knows that something broke.

> **New word: upstream.** The servers behind the proxy. Here, App 1 and App 2.

### Step 4. Your app needs to know who called

All requests now reach your app **from the proxy**. If your app asks "who is this?", the answer is always the proxy's address.

So the proxy writes a note in a header: `X-Forwarded-For: <Asha's address>`.

Be careful: anyone can write a fake note. **Trust this header only when your own proxy wrote it.** Otherwise an attacker sends a new false address each time, and your rate limit never stops him.

### Step 5. It protects you from slow phones

Asha's network is weak, and the download takes 20 seconds. Must your app wait for her?

No. Your app gives the answer to the proxy in 50 ms and moves on to the next user. The proxy holds it and feeds it slowly to Asha. This is called **buffering**.

### Pause and check

- Whom does a reverse proxy work for: clients or servers?
- The proxy gets no valid answer from your app. Which status code does Asha see? (Lesson 11)
- You run only one proxy, and it stops. What happens?

* Answers

  Servers. 502, or 504 if your app was too slow. Everything is down, even if all your apps are healthy. The proxy has become the single point of failure, so run at least two or use a managed service.

### Go deeper

**One idea, many product names.** All of these are reverse proxies. They only specialise in different jobs:

| Kind | Speciality | Examples |
| --- | --- | --- |
| Web server as proxy | TLS, static files, general routing | Nginx, Caddy |
| Load balancer | Spreading traffic, health checks | AWS ALB, HAProxy |
| API gateway | Authentication, quotas, API keys | Kong, AWS API Gateway |
| CDN | Caching close to users | Cloudflare, CloudFront |
| Service mesh sidecar | Service-to-service traffic | Envoy |

You need not learn them all now. A **service mesh** handles traffic between your own services, and Phase 5 returns to it.

**A real Nginx configuration.** Do not read it as one block. Find four parts:

- `upstream api`: the list of app copies. `least_conn` means "choose the one with the fewest active connections".
- `limit_req_zone`: the rate limit, 10 requests per second for each address.
- `server`: listen on 443 and open HTTPS.
- `location /`: pass the request on, with the notes added.

The `map` part and the `Upgrade` lines are only there to let WebSockets through.

```nginx
upstream api {
  least_conn;                                    # fewest active connections
  server 10.0.16.8:3000 max_fails=3 fail_timeout=10s;
  server 10.0.32.9:3000 max_fails=3 fail_timeout=10s;
  keepalive 32;                                  # idle connections kept for reuse
}

map $http_upgrade $connection_upgrade {
  default upgrade;
  ''      '';                                    # empty allows keep-alive
}

limit_req_zone $binary_remote_addr zone=perip:10m rate=10r/s;

server {
  listen 443 ssl;
  http2 on;                                      # Nginx 1.25.1 or later
  server_name api.shop.com;
  ssl_certificate     /etc/ssl/shop/fullchain.pem;
  ssl_certificate_key /etc/ssl/shop/privkey.pem;

  location / {
    limit_req zone=perip burst=20 nodelay;
    proxy_pass http://api;
    proxy_http_version 1.1;
    proxy_set_header Upgrade           $http_upgrade;
    proxy_set_header Connection        $connection_upgrade;
    proxy_set_header Host              $host;
    proxy_set_header X-Forwarded-For   $remote_addr;  # overwrite, do not trust the client
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_connect_timeout 2s;
    proxy_read_timeout    60s;                   # longer than the 30 s heartbeat
  }
}
```

This goes inside the `http` section of Nginx. One warning: if a CDN stands in front of Nginx, every user will appear to come from the CDN's address. Then you must tell Nginx which CDN addresses to trust.

**Build a tiny proxy yourself.** It sends requests to two apps in turn, which is called **round robin**. You will see exactly where 502 and 504 are born:

```js
// mini-proxy.mjs: round robin over two apps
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
}).listen(8081);
```

Stop one of the two apps. Now every second request gives a 502, because this tiny proxy keeps choosing the dead one. Real proxies avoid this with a **health check**: they regularly ask each app "are you well?" and skip those that do not answer.

**Order your timeouts.** Suppose the proxy waits 30 seconds, but your app works for 60. At 30 seconds Asha gets an error, while your app continues for nobody. Then she tries again, and now it does the work twice. So **the inner part must give up before the outer part**: database first, then app, then proxy.

**What you gain and what you pay:**

| Advantages | Disadvantages |
| --- | --- |
| App servers stay private | One more hop, often about 1 ms or less inside a zone |
| Deploy or scale apps unseen | A single point of failure unless you run several |
| One place for TLS, limits, logs | Timeouts and size limits must match the app |
| Shields apps from slow clients | Business rules can creep into its configuration |

**When to use it:** in front of every Node.js app in production. One good layer is often enough. Add a second only if you can say what it does that the first cannot.

### Words you now know

| Word | In one line |
| --- | --- |
| Reverse proxy | Middleman in front of your servers |
| Upstream | The servers behind it |
| Rate limiting | Stopping too many requests |
| `X-Forwarded-For` | The note that says who really called |
| Buffering | Holding data for a slow receiver |
| Round robin | Taking turns |
| Health check | "Are you well?" |

**Common mistakes**

- Running one Nginx and calling it highly available. The proxy now is the single point of failure. Run two or more across zones, or use a managed service.
- Letting outer timeouts be shorter than inner ones. If the proxy gives up at 30 s while the app works for 60 s, the work is wasted and users retry. Each inner layer should give up **before** the layer outside it.
- Forgetting buffering with SSE or streamed responses. Events arrive in one lump. Turn it off for those routes with `proxy_buffering off`.
- Health checks that test the database. One slow database marks every app unhealthy, and the whole site goes down.

**Interview questions**

- Beginner: Is a load balancer a reverse proxy?

  A layer 7 load balancer is. It ends the client's connection and makes its own to the server. Not every reverse proxy balances load: one may sit in front of a single server only for TLS and caching.
- Intermediate: Node.js can serve HTTPS itself. Why add a proxy?

  To run several instances behind one address, deploy without downtime, keep apps off the internet, absorb slow clients, and serve static files and TLS without using the single JavaScript thread. It also centralises limits and logs.
- Advanced: A CDN, an ALB, Nginx and an API gateway all sit in front of one service. How do you review this?

  List what each layer does: TLS, caching, WAF, routing, authentication, rate limits. Remove a layer whose jobs others already cover. Check the timeout order, body size limits, retry counts per layer, how the client IP is passed, and trace IDs. Every layer adds delay, cost and one more place for a 502 to come from. Often the CDN plus one load balancer is enough.

**Exercise.** The CDN times out at 100 s, the load balancer at 60 s, NestJS has no limit, and a report query takes 90 s. What does the user see? Propose a fix that does not just raise the numbers.

- Sample answer

  At 60 s the load balancer returns 504. NestJS and PostgreSQL keep working for 30 s more, and the user retries, doubling the load. Make it asynchronous: `POST /reports` returns 202 with a status URL, a worker builds the file, and the client polls or is notified. Also set a statement timeout in PostgreSQL so no ordinary query runs past, say, 10 s.

## Lesson 19. Forward proxy

**The question:** Reception handles calls coming **in**. Who watches the calls going **out**?

### Step 1. The assistant who calls for you

A manager says to her assistant: "Call the bank for me." The bank sees the assistant's number. The assistant may also refuse: "We are not allowed to call that company." And she writes down every call.

> **New word: forward proxy.** A middleman that makes requests for **clients**. The outside world sees the proxy, not the client.

### Step 2. Do not mix up the two

Ask one question: **whom does it work for?**

|  | Forward proxy | Reverse proxy |
| --- | --- | --- |
| Works for | Clients | Servers |
| Who configures it | The client side | The server side |
| Who is hidden | The client | The application servers |
| Typical job | Filter and log outbound traffic | Balance, protect, cache |
| Examples | Squid, company web gateway | Nginx, ALB, Cloudflare |

Both can be present in one journey:

![A forward proxy on the client side and a reverse proxy on the server side](images/forward-reverse-proxy.png)

At the top, your services go out through **your** forward proxy. At the bottom, the request arrives at **their** reverse proxy.

### Step 3. Why would you want one?

**To stop stolen data from leaving.** Suppose one npm package in your app is malicious. It reads your passwords and tries to send them to the attacker's site. If your servers may call only an approved list, such as your payment and email companies, that call fails.

> **New words: egress and allowlist.** Egress is traffic going out of your network. An allowlist is a list of what is permitted. Everything else is refused.

**To have one known address.** Some banks accept calls only from addresses they have registered. Send those calls through one proxy with a fixed address.

### Pause and check

- Nginx in front of your API: forward or reverse?
- A company blocks social media for its staff. Which kind does it use?
- What is egress?

* Answers

  Reverse, as it works for your servers. Forward, as it controls what the staff, the clients, can reach. Traffic leaving your network.

### Go deeper

**How can it pass on HTTPS, if the box is locked?** It does not open the box. It only builds a tunnel:

1. Your app says to the proxy: `CONNECT api.partner.com:443`.
2. The proxy checks its list. Allowed? Then it connects to that host.
3. From then on it only carries bytes both ways. TLS runs **through** the tunnel.

So the proxy knows **which site** you called, but not what you said.

Some companies do open the box. They install their own CA on staff laptops, so the laptop trusts certificates made by the company. This is why Node.js on an office laptop may show `SELF_SIGNED_CERT_IN_CHAIN`.

**A small egress proxy with an allowlist:**

```js
// egress-proxy.mjs: an allowlist for HTTPS. For learning, not production.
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

proxy.listen(3128, '127.0.0.1');
```

```bash
curl -x http://127.0.0.1:3128 -I https://example.com     # allowed
curl -x http://127.0.0.1:3128 -I https://wikipedia.org   # 403 from the proxy
```

In your own code, the `undici` package has a `ProxyAgent` that sends requests through a proxy. Test each library, because not all follow the `HTTPS_PROXY` setting.

**The proxy alone is not enough.** A malicious package will not politely use your proxy. You must also block direct outgoing traffic at the network level.

**The trade-off.** You gain control, a record of calls and a fixed address. In return, all outgoing calls depend on this one part, and someone must keep the list up to date.

**When to use it:** for payments and health data, for features that open links given by users (SSRF, Lesson 5), and for partners who need a fixed address. A small product can begin with only a NAT gateway.

### Words you now know

| Word | In one line |
| --- | --- |
| Forward proxy | Middleman for clients |
| Egress | Traffic going out |
| Allowlist | Only these are permitted |
| `CONNECT` | "Please build a tunnel to this host" |

**Common mistakes**

- Mixing the two up. Ask: who set it up, and whom does it protect?
- Adding the proxy without blocking direct outbound traffic. Malware will not politely use your proxy.
- Treating a VPN as the same thing. A VPN moves all network traffic at the IP level. A forward proxy handles chosen application traffic.

**Interview questions**

- Beginner: State the difference between a forward and a reverse proxy in one line.

  A forward proxy represents clients to the internet. A reverse proxy represents servers to clients.
- Intermediate: Can a forward proxy read HTTPS traffic?

  Not normally. After `CONNECT` it only copies encrypted bytes. It can read them only if the client trusts a CA that the proxy controls, letting it issue its own certificates.
- Advanced: How would you limit the damage of a compromised npm dependency in production?

  Layer the defences. Block outbound traffic by default and allow named hosts through an egress proxy. Give each service minimal cloud permissions and short-lived credentials. Pin dependencies with a lockfile, and limit install scripts. Alert on denied egress attempts, as they are a strong sign of compromise. Remember that an allowed host, such as general object storage, can still be abused.

**Exercise.** Your API generates link previews by fetching any URL a user pastes. Design the network path so it cannot reach internal systems.

- Sample answer

  Run the fetcher as a separate service in its own subnet, with no route to internal systems and no cloud permissions. Send it through an egress proxy that resolves names itself and refuses internal addresses, including after redirects. Limit protocol to HTTP and HTTPS, response size, time and redirect count. Even if validation has a bug, the network still says no.

## Lesson 20. Latency, bandwidth and throughput

**The question:** Someone says "the system is slow". Slow in what way?

### Step 1. The motorway

Think of a road between two cities:

- **How long one car takes** to drive it. This is latency.
- **How many lanes** the road has. This is bandwidth.
- **How many cars really arrive** each hour. This is throughput.

Three different things. If the road is empty, more lanes do not make your car arrive sooner. At rush hour, they help a lot.

The same words for systems:

| Term | Meaning | Unit | Question |
| --- | --- | --- | --- |
| Latency | Time for one operation | ms | How long do I wait? |
| Round-trip time (RTT) | There and back on the network | ms | How far away is it? |
| Bandwidth | Maximum capacity of the link | Mbit/s, Gbit/s | How wide is the pipe? |
| Throughput | Work actually completed | requests/s, MB/s | How much gets through? |

Watch the units. Networks are sold in **bits**, and files are measured in **bytes**. One byte is 8 bits. So 100 Mbit/s moves only 12.5 MB each second.

### Step 2. Find out which one is the problem

The solution depends on it:

- **One request is slow, even at night with no users.** This is latency. More servers will not help. Look at distance, number of trips and slow queries.
- **Requests are fast at night and slow at noon.** They are waiting in line. This is a throughput problem, and more capacity can help.

### Step 3. Where does the time go?

![Four parts of latency: propagation, transmission, queuing, processing](images/latency-parts.png)

In the motorway story:

1. **Propagation:** the driving time. Depends on distance.
2. **Transmission:** the time for a long convoy to pass the gate. Depends on size and bandwidth.
3. **Queuing:** waiting in traffic.
4. **Processing:** the work at the destination, which is your code and database.

For a small API call over a long distance, number 1 is the largest. For a big video file, number 2. For a busy system, number 3.

### Step 4. The average lies

Ten people wait for coffee. Nine wait 1 minute. One waits 31 minutes. The average is 4 minutes, which describes **nobody**.

> **New word: percentile.** Sort all requests from fastest to slowest. **p50** is the middle one. **p99 = 800 ms** means 99 of 100 requests finished within about 800 ms, and 1 of 100 took longer.

Watch p95 and p99, not the average. The slow 1% are real people, and often your busiest customers.

### Step 5. How many are inside at once?

A shop gets 10 customers per minute, and each stays 5 minutes. How many are inside at any moment? 10 × 5 = 50.

The same for servers: 500 requests per second, 0.2 seconds each. 500 × 0.2 = **100 requests in progress**.

> **New term: Little's Law.** Number inside = arrival rate × time each one stays. It is the most useful formula in this phase.

### Pause and check

- You buy a connection with ten times the bandwidth. Does a tiny API call to America become faster?
- 200 requests per second, and each holds a database connection for 50 ms. How many connections are busy?
- p99 is 2 seconds. What does that mean?

* Answers

  Almost no change, because distance is the problem. 200 × 0.05 = 10. One request in 100 takes longer than about 2 seconds.

### Go deeper

**Why busy systems suddenly become slow.** **Utilisation** means how busy something is. A cashier who is busy half the time has short lines. A cashier who is busy 99% of the time has a very long line, because there is no free moment to catch up.

This table uses a simple model: time = work time / (1 − utilisation). The work is always 10 ms. Everything else is waiting:

| Utilisation | Average time, if the work takes 10 ms |
| --- | --- |
| 50% | 20 ms |
| 80% | 50 ms |
| 90% | 100 ms |
| 95% | 200 ms |
| 99% | 1,000 ms |

See the jump from 90% to 99%: ten times slower, with almost the same load. That is why teams plan for about 60 to 70% and not 95%.

**Little's Law, written as a formula:**

```latex
\text{requests in progress} = \text{throughput} \times \text{latency}
```

Use it to size a database pool. With 500 requests per second, if each holds a connection for the full 200 ms, you need 100 connections. If you hold it only for the 20 ms query, you need about 10, plus some extra for busy moments. **So take a connection late and give it back early.**

**Small risks add up.** Suppose each call has a 1% chance of being slow. A page that makes 5 calls has about a 5% chance of at least one slow call. With 100 calls it is 63%. This is one reason to make fewer calls.

**Numbers worth remembering.** They are rough, and that is enough for design. (ns is a billionth of a second, µs is a millionth, ms is a thousandth.)

| Operation | Time |
| --- | --- |
| Read from main memory | 100 ns |
| Read from a local NVMe SSD | 100 µs |
| Round trip within a data centre zone | 0.5 ms |
| Redis GET over the local network | under 1 ms |
| Indexed PostgreSQL lookup | about 1 ms |
| Round trip Mumbai to Singapore | 60 ms |
| Round trip Mumbai to Virginia | 200 ms |

**"Fast" means different things to different products**

- **Netflix** needs throughput. A lot of data must flow, but it can load some in advance, so a small delay does not matter.
- **An online game** needs low latency. There is little data, but every millisecond is felt.
- **A taxi app** needs both when it matches riders and drivers, so it splits the work by area.

**Measure your own API.** This script sends many requests and prints throughput and percentiles. **Concurrency** is how many run at the same time:

```js
// load.mjs: node load.mjs http://localhost:3000/health 2000 50
const [url, total = '2000', concurrency = '50'] = process.argv.slice(2);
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
```

Run it with concurrency 10, then 50, 200 and 500. At first, throughput grows. Then it stops growing and only the waiting grows. **That point is the limit of your system.** Test only systems you own.

**Sometimes you must choose.** Waiting to collect 100 rows and inserting them together, called **batching**, improves throughput. But the first row waits for the other 99, so its latency is worse.

**What to try first:** (**Tail latency** means the slowest requests, such as p99. **Fan-out** means one request that causes many others.)

| To improve | Try, in this order |
| --- | --- |
| Latency of small calls | Fewer round trips, closer servers, caching, then faster code |
| Large transfers | Compression, smaller formats, CDN, parallel parts |
| Throughput | Remove the bottleneck, batch, then add servers |
| Tail latency | Timeouts, lower utilisation, fewer fan-out calls |

**One idea for the advanced question below.** TCP sends some data, then must wait for an ACK before sending more. The amount it may send before waiting is called the **window**. If the window is small and the distance is long, most of the time is spent waiting, even on a very wide road. The amount needed to keep the road full is the **bandwidth-delay product**: bandwidth × round-trip time.

### Words you now know

| Word | In one line |
| --- | --- |
| Latency | How long one request takes |
| Bandwidth | How much could pass |
| Throughput | How much really passes |
| Percentile (p99) | 99 of 100 are at least this fast |
| Little's Law | Inside = arrival rate × time |
| Utilisation | How busy something is |
| Concurrency | How many at the same time |
| Batching | Doing many together |
| Tail latency | The slowest requests |

**Common mistakes**

- Reporting only the average.
- Averaging p99 values from several servers. Percentiles cannot be averaged. Combine the histograms.
- Testing from your laptop on the same network and expecting users to see the same times.
- Buying bandwidth to fix a problem caused by distance or a slow query.

**Interview questions**

- Beginner: What is the difference between bandwidth and throughput?

  Bandwidth is the maximum a link can carry. Throughput is what you actually achieve, reduced by latency, loss, protocol overhead and slow endpoints.
- Intermediate: Can a system have high throughput and high latency?

  Yes. A batch pipeline may process a million records per second while each record waits ten minutes. A truck full of disks has huge throughput and terrible latency.
- Advanced: A 10 Gbit/s link with 200 ms RTT gives only 2.6 Mbit/s for one connection using a 64 KB window. Why?

  TCP can have only one window of unacknowledged data in flight. 64 KB per 200 ms is about 2.6 Mbit/s, whatever the link speed. Filling it needs the bandwidth-delay product: 10 Gbit/s × 0.2 s = 250 MB. Enable window scaling, enlarge buffers, use parallel connections, or move the data closer. Packet loss lowers it further.

**Exercise.** An image service receives 1,200 requests per second, with an average image of 250 KB and 150 ms average latency. Calculate outbound bandwidth and concurrent requests. A CDN then serves 90% of traffic. What remains at the origin?

- Sample answer

  Bandwidth: 1,200 × 250 KB = 300 MB/s = 2.4 Gbit/s. Concurrency: 1,200 × 0.15 = 180. With the CDN, the origin sees 120 requests per second, 240 Mbit/s, and about 18 concurrent requests at the same latency. Plan for the bad day too: if the CDN cache is emptied, the origin briefly faces ten times its normal load.
