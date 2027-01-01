# Phase 1: Computer Networking

## Code

| File | Lesson | Needs |
|------|--------|-------|
| `interfaces.mjs` | 1. Networks | - |
| `ssrf-guard.mjs` | 5. Public and private IPs | - |
| `dns.mjs` | 7. DNS | internet |
| `framing.mjs` | 8. TCP and UDP | - |
| `reuse.mjs` | 9. Handshake | internet |
| `raw-http.mjs` | 10. HTTP lifecycle | curl |
| `cert-check.mjs` | 15. TLS | internet |
| `chat.mjs` | 17. WebSockets | Redis, `npm install` |
| `mini-proxy.mjs`, `app.mjs` | 18. Reverse proxy | - |
| `nginx.conf` | 18. Reverse proxy | Nginx |
| `egress-proxy.mjs` | 19. Forward proxy | curl |
| `load.mjs` | 20. Latency and throughput | a server you own |

Start Redis for `chat.mjs` with Docker: `docker run -p 6379:6379 redis`

## Notes

Copy `notes/_template.md` to `notes/lesson-01.md` and fill it in after each lesson.

## Mini-project

The live order tracker from the Practice tab goes in `mini-project/`.
