# Practice: labs, mini-project, exit test

Reading gives you the words. Breaking things on purpose gives you the judgement. Do the labs first, then the mini-project, then the exit test without notes.

## Labs

Each takes 20 to 40 minutes. Write one paragraph per lab on what surprised you.

1. **Watch a handshake.** Install Wireshark, filter on `tcp.port == 443`, and open a site you have not visited today. Find SYN, SYN-ACK, ACK and the ClientHello. Can you see the hostname? Can you see the path?
2. **Walk the DNS tree.** Run `dig +trace example.com`. Identify the root, `.com` and authoritative answers. Then run `dig example.com` twice and watch the TTL count down.
3. **Feel distance.** Run the `curl -w` command from Lesson 10 against one site near you and one on another continent. Work out the round-trip time of each from the output.
4. **Cause a 502 and a 504.** Start the mini-proxy from Lesson 18 with two small apps. Kill one for the 502. Add a route that never answers for the 504. Explain each in one sentence.
5. **Exhaust a pool.** Set your PostgreSQL pool to 5 connections and add an endpoint that runs `SELECT pg_sleep(0.2)`. Predict the maximum requests per second with Little's Law, then measure it with `load.mjs`.

- Expected result for lab 5

  Throughput = connections / time held = 5 / 0.2 = 25 requests per second. With 50 concurrent clients, average latency approaches 50 / 25 = 2 seconds, though each query takes only 200 ms. The rest is waiting for a connection.

## Mini-project: a live order tracker

Build a small system that uses every lesson in this phase. Allow one to two weekends.

![Mini-project: Next.js page, Nginx, two NestJS instances, Redis and PostgreSQL](images/mini-project.png)

**What it does.** A user logs in, places an order and watches its status change live. A second, admin user changes the status.

| Requirement | Lessons | Done when |
| --- | --- | --- |
| Only Nginx publishes a port | 5, 6, 18 | `psql` and `redis-cli` from your host cannot connect |
| HTTPS with a local CA such as `mkcert`, HTTP redirects | 14, 15 | No browser warning, no redirect loop |
| Login with a Redis session cookie | 13 | Restarting an API container logs nobody out |
| `POST /orders` with an idempotency key | 11, 16 | Sending it twice creates one order |
| `GET /orders/:id` with an ETag | 12 | A repeat request returns 304 |
| Status update uses `If-Match` | 12 | Two admins editing at once: one gets 412 |
| Live status over WebSocket or SSE | 17 | Works with the user on API 1 and the admin on API 2 |
| Keep-alive and timeouts set on every hop | 9, 18 | You can list each timeout, and inner ones are shorter |
| Load test with p50, p95 and p99 | 20 | You can name the bottleneck and show evidence |

**Then break it.** For each failure, write what the user sees, what the logs show, and what you would change.

- Stop one NestJS container while the load test runs.
- Stop Redis. What still works? What should?
- Cut the browser's network for 30 seconds while the status changes. Is the update missed?
- Let the certificate expire, by issuing one that is already out of date.

**Write a one-page decision record.** State why you chose WebSocket or SSE, sessions or tokens, and where TLS ends. For each, name one alternative and the reason you rejected it. Architects are judged on this page more than on the code.

## Interview questions that cross topics

The lessons test single ideas. Real interviews combine them.

- 1\. Users in Australia say the app is slow. Users in the US are happy. Your servers are in Virginia. Walk through your approach.

  Measure from Australia first: DNS, connect, TLS, first byte, download. Expect about a 200 ms round trip. Count round trips per page. Then act by cost: cache static files on a CDN, end TLS at the edge, enable HTTP/3, remove sequential calls, and cache public API responses at the edge. Only then consider a Sydney region with read replicas, because that brings replication lag and consistency questions.
- 2\. The site went down for 20 minutes. DNS was fine, servers were healthy, CPU was low, and all requests gave 504. What could it be?

  Low CPU with timeouts means waiting, not working. Likely: database connections exhausted by a slow query or lock, a dependency called without a timeout, or a full pool. Check connections in use, queries in progress and locks, and outgoing calls. Prevent it with timeouts on every call, a statement timeout, separate pools per dependency, and an alert on pool wait time.
- 3\. Design the connection layer for a chat app with 5 million people online at once.

  Suppose one server holds 100,000 connections. That is 50 servers, and about 75 with headroom. Use a layer 4 or WebSocket-aware load balancer, and thin connection servers that do little besides hold sockets. Keep a registry of which server holds each user. Route messages to that server through a message bus, as broadcasting everything to 75 servers is wasteful. Store before delivering, resume by last message ID, send heartbeats, reconnect with jitter. Check the 100,000 figure with a load test: memory per connection and message rate decide it.
- 4\. Where would you end TLS for a payments system, and why?

  At the edge, to inspect and filter traffic, then encrypt again to the services. Card data must not cross the internal network in plain text, and compliance will ask. Use mutual TLS between services so each proves its identity. The costs are certificate automation and some CPU. Keep card data in as few services as possible, so that fewer need the strictest controls.
- 5\. A mobile client on a poor network shows duplicate orders. Trace the cause through the layers and fix it.

  The request arrived, the response was lost, and the app or the user retried. TCP cannot help, since the retry is a new request, perhaps on a new connection. POST is not idempotent, so add a client-generated idempotency key with a unique constraint. Create the key when the checkout screen opens, not on each tap. Disabling the button helps the experience but guarantees nothing.

## Revision checklist

Tick an item only if you can explain it aloud for a minute without notes.

**Foundations and addressing**

- [ ] Name the four layers and one protocol in each
- [ ] Explain why distance sets a minimum latency
- [ ] Read a CIDR block and size a subnet
- [ ] Draw a VPC with public and private subnets, and place NAT
- [ ] Explain the 4-tuple and ephemeral port exhaustion

**Names and connections**

- [ ] Trace a DNS lookup from empty caches
- [ ] Plan a DNS migration using TTL
- [ ] Explain why failover by DNS misses pooled connections
- [ ] Compare TCP and UDP, and say when UDP wins
- [ ] Draw the three-way handshake and state its cost
- [ ] Tell `ECONNREFUSED`, `ETIMEDOUT` and `ECONNRESET` apart

**HTTP and security**

- [ ] List the steps from click to response, with the NestJS order
- [ ] Define safe and idempotent, with examples
- [ ] Choose between 400, 401, 403, 404, 409 and 429
- [ ] Say what 502, 503 and 504 each point to
- [ ] Write `Cache-Control` for static, public and private content
- [ ] Explain each cookie attribute and the attack it limits
- [ ] Explain the TLS 1.3 handshake and the certificate chain
- [ ] Compare the three places TLS can end

**APIs, proxies and performance**

- [ ] Design resource URLs, including a business action
- [ ] Choose between polling, SSE and WebSocket
- [ ] Scale WebSockets beyond one server
- [ ] Explain forward and reverse proxies to a junior colleague
- [ ] Order timeouts correctly across three hops
- [ ] Use Little's Law to size a connection pool
- [ ] Explain why p99 matters more than the average

## Exit test

Allow 45 minutes, with no notes. Give each question 0, 1 or 2 points: 0 for wrong, 1 for the right idea, 2 for a correct answer with its reason or trade-off.

1. A new HTTPS connection uses TLS 1.3 with a 120 ms round trip. How long until the first byte, if the server needs 40 ms and DNS is cached?
2. Why can a server accept 200,000 connections on port 443, when there are only 65,536 ports?
3. You change a DNS record with a TTL of 3600. When is it safe to turn off the old server?
4. Your load balancer's idle timeout is 60 s and your app's keep-alive timeout is 5 s. What will users see?
5. Which can be retried safely without extra work: GET, PUT, POST, DELETE? Why?
6. A CDN shows one user's name to another. Which header was probably wrong?
7. Your API handles 800 requests per second, and each holds a database connection for 25 ms. How many connections are busy on average?
8. Product wants live notifications in the web app, server to client only. What do you choose, and why?
9. Why is `X-Forwarded-For` dangerous for rate limiting?
10. Average latency is 60 ms and p99 is 2 s. A page makes 10 independent API calls. Roughly what share of pages hit a slow call?

- Answers
  1. TCP 120 + TLS 120 + request 120 + 40 = 400 ms.
  2. A connection is identified by the 4-tuple. Client IPs and ports differ, so the server needs only one port. Memory and file descriptors are the limits.
  3. After at least an hour, and only once its traffic has stopped. Some resolvers and long-lived connections ignore the TTL.
  4. Occasional random 502s, when the app closes a connection just as the load balancer reuses it. Set the app above 60 s.
  5. GET, PUT and DELETE, as they are idempotent by definition, provided your code respects that. POST needs an idempotency key.
  6. `Cache-Control`. A personalised response was marked `public` or given a shared lifetime. It should be `private` or `no-store`.
  7. 800 × 0.025 = 20. Provide more, to cover bursts.
  8. SSE. It is one way, plain HTTP, and reconnects automatically. WebSocket is justified only if the client must also send often.
  9. Clients can send it themselves with any value, so an attacker gets a fresh limit each time. Trust only what your own proxy sets.
  10. 1 − 0.99^10 = about 9.6%.

| Score | What it means | Next step |
| --- | --- | --- |
| 17 to 20 | Ready | Start Phase 2 |
| 12 to 16 | Nearly | Reread the lessons you missed, retake in three days |
| Below 12 | Not yet | Redo the labs; they teach faster than rereading |

## What to carry into Phase 2

Four ideas from this phase return in databases:

- A **connection** is expensive, so it is pooled, and pools have limits.
- A **timeout** leaves the result unknown, so writes must be safe to repeat.
- **Round trips** dominate, which is why one join often beats a hundred small queries.
- A **cached copy** can be stale. A read replica has the same problem.
