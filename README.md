# System Design Prep

My path from full-stack developer to software architect: system design fundamentals, with notes, runnable Node.js examples, and projects.

Phase 1 is the only phase with lessons and code so far. Details for each file are in [phase-1-networking/README.md](phase-1-networking/README.md).

## Layout

```
phase-1-networking/     lessons, notes/, code/, mini-project/
phase-2-databases/
phase-3-operating-systems/
phase-4-backend/
phase-5-distributed-systems/
phase-6-dsa/
```

Each phase has a `notes/` folder for write-ups and a `code/` folder for examples.

## How I work

1. Read one lesson: the steps first, "Go deeper" the next day.
2. Copy `phase-1-networking/notes/_template.md` to `phase-1-networking/notes/lesson-XX.md` and write it in my own words.
3. Run the code for that lesson, when the lesson has a file.
4. Commit: `Lesson 7: DNS notes and dns.mjs`.
5. Check the row below.

## Progress

### Phase 1: Networking

| # | Lesson | Code | Notes | Ran | Date |
|---|--------|------|:-----:|:---:|------|
| 1 | Computer networks | [interfaces.mjs](phase-1-networking/code/interfaces.mjs) | [ ] | [ ] | |
| 2 | How the internet works | | [ ] | [ ] | |
| 3 | Client-server architecture | | [ ] | [ ] | |
| 4 | IP addresses | | [ ] | [ ] | |
| 5 | Public and private IPs | [ssrf-guard.mjs](phase-1-networking/code/ssrf-guard.mjs) | [ ] | [ ] | |
| 6 | Ports | | [ ] | [ ] | |
| 7 | DNS | [dns.mjs](phase-1-networking/code/dns.mjs) | [ ] | [ ] | |
| 8 | TCP and UDP | [framing.mjs](phase-1-networking/code/framing.mjs) | [ ] | [ ] | |
| 9 | TCP handshake | [reuse.mjs](phase-1-networking/code/reuse.mjs) | [ ] | [ ] | |
| 10 | HTTP lifecycle | [raw-http.mjs](phase-1-networking/code/raw-http.mjs) | [ ] | [ ] | |
| 11 | Methods and status codes | | [ ] | [ ] | |
| 12 | HTTP headers and caching | | [ ] | [ ] | |
| 13 | Cookies and sessions | | [ ] | [ ] | |
| 14 | HTTP and HTTPS | | [ ] | [ ] | |
| 15 | TLS handshake | [cert-check.mjs](phase-1-networking/code/cert-check.mjs) | [ ] | [ ] | |
| 16 | REST | | [ ] | [ ] | |
| 17 | WebSockets | [chat.mjs](phase-1-networking/code/chat.mjs) | [ ] | [ ] | |
| 18 | Reverse proxy | [mini-proxy.mjs](phase-1-networking/code/mini-proxy.mjs), [app.mjs](phase-1-networking/code/app.mjs), [nginx.conf](phase-1-networking/code/nginx.conf) | [ ] | [ ] | |
| 19 | Forward proxy | [egress-proxy.mjs](phase-1-networking/code/egress-proxy.mjs) | [ ] | [ ] | |
| 20 | Latency, bandwidth, throughput | [load.mjs](phase-1-networking/code/load.mjs) | [ ] | [ ] | |

- [ ] Labs 1 to 5
- [ ] Mini-project: live order tracker (`phase-1-networking/mini-project/`)
- [ ] Exit test score: __ / 20

### Later phases

- [ ] [Phase 2: Databases](phase-2-databases/)
- [ ] [Phase 3: Operating systems](phase-3-operating-systems/)
- [ ] [Phase 4: Backend engineering](phase-4-backend/)
- [ ] [Phase 5: Distributed systems](phase-5-distributed-systems/)
- [ ] [Phase 6: Data structures and algorithms](phase-6-dsa/)
- [ ] Phase 7: Docker, cloud, deployment and DevOps

## Running the code

Needs Node.js 22 or later.

```bash
npm install
node phase-1-networking/code/framing.mjs
```

`chat.mjs` needs Redis on port 6379:

```bash
docker run -p 6379:6379 redis
```

Some files also need a network connection, curl, or Nginx. The first comment in each file says which lesson it belongs to and how to run it. The full list is in [phase-1-networking/README.md](phase-1-networking/README.md).
