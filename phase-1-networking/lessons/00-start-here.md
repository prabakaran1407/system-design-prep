# Phase 1: Computer Networking Fundamentals

Dec 10, 2026 · @Praba

Every architecture diagram is boxes joined by lines. You already know how to build the boxes. This phase teaches the lines: what they cost, how they fail, and who can listen in.

## What you will be able to do

- Trace a request from a browser to your NestJS handler and back, naming each hop and its cost.
- Explain a slow or failing request by layer: DNS, TCP, TLS, HTTP, proxy or application.
- Choose between TCP and UDP, REST and WebSockets, sessions and tokens, and defend the choice.
- Place proxies, private networks and TLS termination correctly in a design.
- Estimate latency and bandwidth before anything is built.

## How deep to go

**Master** means you can explain the internals on a whiteboard and debug it in production. **Working** means you can use it correctly and know its failure modes. **Overview** means you know what it is and when to look it up.

| Lesson | Topic | Depth | Why it matters to an architect |
| --- | --- | --- | --- |
| 1 | Computer networks | Overview | Gives you the layer vocabulary |
| 2 | How the internet works | Overview | Explains why distance and routing matter |
| 3 | Client-server architecture | Working | The base shape of most systems |
| 4 | IP addresses | Working | Needed to plan cloud networks |
| 5 | Public and private IPs | Working | Decides what attackers can reach |
| 6 | Ports | Working | Connection limits come from here |
| 7 | DNS | Master | Controls failover, migration and routing |
| 8 | TCP and UDP | Master | Sets the reliability and latency trade-off |
| 9 | TCP handshake | Master | Explains connection pooling and regional latency |
| 10 | HTTP lifecycle | Master | Your daily debugging map |
| 11 | Methods and status codes | Master | Retries, caches and alerts depend on them |
| 12 | HTTP headers | Master | Caching, security and tracing live here |
| 13 | Cookies and sessions | Master | Decides whether servers can scale out |
| 14 | HTTP and HTTPS | Working | Where encryption starts and stops |
| 15 | TLS handshake | Working | Explains certificate outages and setup cost |
| 16 | REST fundamentals | Master | Your main contract between teams |
| 17 | WebSockets | Master | Stateful connections change how you scale |
| 18 | Reverse proxy | Master | Appears in nearly every design |
| 19 | Forward proxy | Overview | Controls outbound traffic |
| 20 | Latency, bandwidth, throughput | Master | The language of every capacity discussion |

## How to study it

One lesson a day is enough. Every lesson has the same parts, so you always know where to stop.

1. **First reading:** only the numbered steps, then "Pause and check". About 20 minutes.
2. **Next day:** "Go deeper". Run the code there. The examples use Node.js 22 or later, and files ending in `.mjs` need no build step.
3. **Then:** look at "Words you now know", cover the right column, and explain each word aloud.
4. **Last:** the interview questions and the exercise. Answer first, then open the solution.

If a word is new and you cannot find its meaning, look in the word tables of the earlier lessons. The lessons build on each other, so read them in order.

With 20 lessons, plan about four weeks. Then do the Practice tab.

The next section shows the whole phase at once. If it looks like too much today, skip it and begin with tab 1. Come back after tab 7, and you will understand every line.

## The whole phase in one picture

This is what happens the first time someone in Mumbai opens an HTTPS API hosted in Virginia. Numbers in brackets are the lessons that explain each step.

![Sequence of a first HTTPS request: DNS, TCP, TLS, HTTP, proxy, app and database](images/phase-overview.png)

Assume a 200 ms round trip between the two cities, 30 ms for DNS and 50 ms of server work. These are round numbers for illustration.

| Step | First request | Next request, same connection |
| --- | --- | --- |
| DNS lookup | 30 ms | 0 ms (cached) |
| TCP handshake, 1 round trip | 200 ms | 0 ms (reused) |
| TLS 1.3 handshake, 1 round trip | 200 ms | 0 ms (reused) |
| HTTP request, 1 round trip plus server work | 250 ms | 250 ms |
| **Total** | **680 ms** | **250 ms** |

The application took 50 ms in both cases. Making it twice as fast saves 25 ms. Reusing the connection saves 430 ms, and moving the server closer shrinks almost every row. Much of architecture is knowing which row to attack.
