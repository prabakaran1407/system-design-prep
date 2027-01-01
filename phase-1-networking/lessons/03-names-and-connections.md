# Names and connections: DNS, TCP, UDP

DNS turns a name into an address, and you can change that answer without touching clients. TCP turns unreliable packets into a reliable stream, and charges you round trips for it.

## Lesson 7. DNS and DNS resolution

**The question:** Asha types `shop.com`. But routers need a number, like `203.0.113.10`. Who turns the name into the number?

### Step 1. A contact list for the internet

You do not remember your friends' phone numbers. You tap a name, and your phone finds the number.

> **New word: DNS.** Domain Name System. It turns a name into an IP address.

There is a second benefit, and for you it is the bigger one. If your friend changes numbers, you update the contact and still tap the same name. In the same way, **you can move your server to a new address, and users still type the same name.**

### Step 2. One list would be too big, so it is split

No single computer holds every name in the world. The work is shared, like finding a desk in a huge company:

- The main gate knows which **building** to send you to.
- The building knows which **floor**.
- The floor knows the exact **desk**.

For `api.shop.com`, read the name from right to left: first `.com`, then `shop.com`, then `api.shop.com`.

### Step 3. Someone does the walking for you

Asha's phone does not visit all these places. It asks a helper, usually run by her mobile operator, and the helper does the walking.

> **New words: resolver and authoritative server.** The resolver is the helper who goes and asks. The authoritative server is the "desk": it holds the real answer for shop.com.

![DNS resolution through the resolver, root, .com and authoritative servers](images/dns-resolution.png)

Read it from top to bottom. The resolver asks three times. The first two answers are only "ask them instead". The third is the real address. The **root server** is the main gate.

### Step 4. The answer is remembered for a while

Doing that walk every time would be slow. So the resolver keeps the answer, and so may the phone. But for how long? The answer itself says so.

> **New words: cache and TTL.** A cache is a saved copy, kept to avoid asking again. TTL (time to live) is how many seconds the copy may be used.

TTL 60 means "you may reuse this for one minute, then ask again".

### Step 5. You cannot take an answer back

Suppose the TTL is one hour, and you move your server now. Someone who asked one minute ago keeps the **old** address for the next 59 minutes. You cannot call them and correct it.

So before a move, engineers do this:

1. Lower the TTL from one hour to one minute.
2. Wait at least one hour, so that all the old copies expire.
3. Change the address. Now most people follow within about a minute.
4. Keep the old server running until nobody visits it.

### Pause and check

- Who holds the real answer for shop.com: the resolver or the authoritative server?
- The TTL is 300. How long may a resolver reuse the answer?
- Why lower the TTL **before** the move, and not during it?

* Answers

  The authoritative server. Five minutes. Because copies already given out still carry the old, long TTL, and you must wait for those to expire.

### Go deeper

**DNS stores more than addresses.** Each kind of entry is called a **record**. Learn the first two rows now, and look up the rest when needed:

| Record | Holds | Example use |
| --- | --- | --- |
| `A` / `AAAA` | IPv4 / IPv6 address | `api.shop.com` to a load balancer |
| `CNAME` | Another name | `www` to a CDN hostname |
| `MX` | Mail servers | Email delivery |
| `TXT` | Free text | Domain ownership, SPF for email |
| `NS` | Authoritative servers | Delegating a zone |
| `SRV` | Host and port | Service discovery |
| `CAA` | Allowed certificate issuers | Certificate safety |

A CNAME is like a contact that says "see: Ravi's office". It points to another **name**, not to a number. It is not allowed on the bare domain `shop.com`, only on names such as `www.shop.com`. Many DNS companies offer an `ALIAS` record to get around this.

**DNS can also direct traffic.** The authoritative server may give different people different answers:

| Routing policy | How it answers | Use |
| --- | --- | --- |
| Weighted | 95% old IP, 5% new | Gradual migration |
| Latency or geo | Nearest region | Global products such as Netflix |
| Failover | Backup when a health check fails | Disaster recovery |

**Failover** means switching to a spare when the main one breaks.

**DNS in Node.js.** There are two ways to ask, and they behave differently:

```js
// dns.mjs
import dns from 'node:dns/promises';

// Uses the operating system (hosts file included). This is what HTTP clients use.
console.log(await dns.lookup('example.com', { all: true }));

// Sends a real DNS query and can show the TTL. Ignores the hosts file.
console.log(await dns.resolve4('example.com', { ttl: true }));
```

The first one, `dns.lookup`, has a hidden cost. Node.js gives it to a small team of background workers, only four by default, called the **thread pool**. File reading and password hashing use the same four. So if DNS is slow, reading files can become slow too. Reusing connections avoids most lookups.

**How long should a TTL be?** It is a trade. Short means you can change quickly, but people ask more often. Long means fewer questions, but mistakes stay longer.

| TTL | Good for | Cost |
| --- | --- | --- |
| 30 to 60 s | Records you may fail over | More lookups |
| 300 s | A sensible default | Five-minute tail on changes |
| 3600 s or more | Stable records such as MX | Slow to fix mistakes |

**A trap with open connections.** DNS is asked only when a **new** connection starts. If your API already has an open connection to the old database, it keeps using it, even after the DNS record changes. Remember this one. It surprises teams during real failures.

**When to use it:** use DNS to choose the **region**. Use a load balancer to choose the **server**. DNS is too slow to react to one busy machine.

### Words you now know

| Word | In one line |
| --- | --- |
| DNS | Turns a name into an address |
| Resolver | The helper who goes and asks |
| Authoritative server | Holds the real answer |
| Cache | A saved copy |
| TTL | How long the copy may be used |
| A record | Name to IPv4 address |
| CNAME | Name to another name |
| Failover | Switching to a spare |

**Common mistakes**

- "DNS propagates." Nothing is pushed. Old cached answers simply expire.
- Trusting every client to respect TTL. Some resolvers and long-running processes hold on longer.
- Forgetting that open connections ignore DNS changes. A pool keeps using the old IP until it reconnects. This bites during database failover.
- Creating a record after looking it up. The "does not exist" answer is cached too.

**Interview questions**

- Beginner: What is the difference between an A record and a CNAME?

  An A record maps a name to an IPv4 address. A CNAME maps a name to another name, which is then looked up. Use a CNAME when someone else, such as a CDN, controls the final IP.
- Intermediate: What is the difference between a recursive and an authoritative server?

  A recursive resolver works for clients. It walks the tree and caches answers. An authoritative server holds the actual records for a zone and answers only for that zone.
- Advanced: You failed over the database by changing DNS with a 30-second TTL, yet some API servers still hit the old one after ten minutes. Why?

  Their pooled connections stayed open, so no new lookup happened. Close connections on the old primary, set a maximum connection lifetime in the pool, and make clients reconnect on read-only errors. Also check that no client caches DNS forever. A proxy in front of the database hides this from applications.

**Exercise.** Your domain has a TTL of 86,400 seconds. You must move to a new load balancer this Saturday at 02:00 with no downtime. Write the timeline.

- Sample answer

  By Thursday night: set the TTL to 60, because caches may hold the old value for 24 hours. Friday: test the new load balancer directly with `curl --resolve`. Saturday 02:00: change the record. Keep both running and watch the old one's traffic drain. Sunday: retire the old one and raise the TTL to 300 or more. To roll back, point the record at the old address.

## Lesson 8. TCP and UDP

**The question:** Packets can get lost or arrive in the wrong order. So how does Asha's order arrive complete and correct?

### Step 1. The network makes no promises

IP, from Lesson 4, only **tries** to deliver each packet. One may disappear. Packet 3 may arrive before packet 2. Somebody must deal with that.

There are two ways to deal with it, so there are two protocols.

### Step 2. TCP: "I will make sure you get everything"

Imagine sending a 10-page letter, with each page posted separately. You number the pages. Your friend messages you: "got 1, 2, 3 and 5". You see that 4 is missing, so you send page 4 again. Your friend puts them in order.

> **New word: TCP.** A protocol that delivers everything, in the right order. It numbers the data, waits for confirmation and sends lost parts again.

> **New word: ACK.** Short for acknowledgement. The message that says "I got it".

### Step 3. UDP: "I send it and move on"

Now imagine a live cricket commentary. If you miss one sentence, you do not want the speaker to stop and repeat it. You want the **next** ball.

> **New word: UDP.** A protocol that just sends. No numbering, no confirmation, no repeating.

In a video call, a lost moment causes a small glitch, and the call goes on. If the call waited for every lost packet, it would keep freezing.

### Step 4. How to choose

Ask one question: **is late data still useful?**

- A bank transfer that arrives one second late is still needed. Use TCP.
- A video frame that arrives one second late is useless. Use UDP.

![Decision tree for choosing TCP, UDP or QUIC](images/tcp-udp-choice.png)

Ignore the QUIC box for now. It comes in "Go deeper". For most of your work, the answer is TCP: HTTP/1.1, PostgreSQL and Redis all use it.

### Step 5. TCP arrived is not the same as "done"

An ACK means the bytes reached the other **machine**. It does not mean the other **program** finished the work. The program may crash one moment later.

It is like a courier's delivery receipt. It proves the parcel reached the house, not that Ravi opened it. This is why databases and queues send their own "done" messages.

### Pause and check

- Which one sends lost data again?
- Which would you choose for a chat message? For a voice call?
- You received an ACK. Was the order saved in the database?

* Answers

  TCP. Chat message: TCP. Voice call: UDP. Not necessarily, because the ACK only says the bytes arrived at the machine.

### Go deeper

**How fast should TCP send?** It watches two limits:

- **The receiver may be slow.** The receiver keeps saying how much space it has left. This is **flow control**.
- **The road may be crowded.** The sender starts gently, and speeds up while all goes well. If packets get lost, it slows down. This is **congestion control**, and the gentle beginning is called **slow start**.

Slow start matters to you. A new connection sends only about 14 KB in the first trip, then roughly doubles each time. So a 100 KB response on a **new** connection needs three or four round trips. That is one more reason to keep responses small and reuse connections.

**Side by side:**

|  | TCP | UDP |
| --- | --- | --- |
| Setup | 1 round trip | None |
| Delivery and order | Guaranteed while the connection lives | Not guaranteed |
| Data shape | Byte stream, no message edges | Separate messages |
| Congestion control | Built in | You must add it |
| Header | 20 bytes or more | 8 bytes |
| One to many | No | Yes, within supporting networks |
| Used by | HTTP/1.1, HTTP/2, databases, SSH | DNS, voice, games, QUIC |

**A weakness of TCP, and the new answer.** TCP insists on order. If packet 2 is lost, then packets 3, 4 and 5 must wait, even if they belong to a different request. It is like a one-lane road, where one stopped car blocks everyone behind it. The name is **head-of-line blocking**.

**HTTP/2** sends many requests over one TCP connection, which is one lane. So one lost packet delays them all. **HTTP/3** uses a newer protocol called **QUIC**. It is built on UDP, checks delivery itself, and gives each request its own lane. Your CDN or load balancer can usually turn it on for you.

**A practical choice.** A taxi app sends the driver's position every few seconds. The old position becomes useless quickly, so UDP sounds perfect. Yet most teams use TCP or HTTP here. It works on every network, the libraries are ready, and a few updates per second is light work. The best choice in theory is not always the best for your team.

**One surprise when you write TCP code.** TCP sends a stream of bytes, like water in a pipe. It does not keep your messages separate. You send two messages, and the other side may receive them glued together, or cut in the middle. So you must mark where each message ends. This is called **framing**. Here we end each message with a new line:

```js
// framing.mjs: newline-delimited JSON over TCP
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
```

When you run it, you will probably see two raw chunks but three messages. The first chunk holds two and a half messages. HTTP has the same problem, and solves it with the `Content-Length` header: "this body is 26 bytes long".

**The trade-off.** TCP is easy to use correctly, but it costs time to set up and it waits when packets are lost. UDP is quick and free, but anything you want beyond "send" you must build yourself.

### Words you now know

| Word | In one line |
| --- | --- |
| TCP | Everything arrives, in order |
| UDP | Send and move on |
| ACK | "I got it" |
| Flow control | Do not flood the receiver |
| Congestion control | Do not flood the network |
| Slow start | Begin gently, then speed up |
| Head-of-line blocking | One lost packet holds up the rest |
| QUIC | Newer protocol on UDP, used by HTTP/3 |
| Framing | Marking where a message ends |

**Common mistakes**

- "UDP is faster." It has less setup and no waiting. For bulk transfer, TCP fills the link well.
- "TCP guarantees my message was processed." It guarantees bytes reached the other kernel. The application may crash before reading them. This is why queues and databases send their own acknowledgements.
- Expecting one `data` event per `write`.

**Interview questions**

- Beginner: Why does DNS use UDP?

  A question and answer usually fit in one packet each. A TCP handshake would add a full round trip. If a reply is lost, the client simply asks again. DNS uses TCP when answers are large.
- Intermediate: What is the difference between flow control and congestion control?

  Flow control protects the receiver from being overwhelmed, using the window it advertises. Congestion control protects the network, using the sender's own estimate. The sender obeys the smaller of the two.
- Advanced: Your API moved from HTTP/1.1 to HTTP/2 and got slower on poor mobile networks. Explain.

  HTTP/1.1 browsers opened about six connections per host, so one lost packet stalled one sixth of the traffic. HTTP/2 uses one TCP connection, so one loss stalls every stream. HTTP/3 removes this, since QUIC orders each stream independently.

**Exercise.** Choose a transport for each and give one reason: bank transfer, live cricket commentary audio, WhatsApp text, multiplayer player position, application logs to a central server.

- Sample answer

  Bank transfer: TCP, nothing may be lost. Live audio: for a two-way call use UDP; for one-way streaming with a few seconds of buffer, HTTP over TCP or QUIC works and caches well. WhatsApp text: TCP, plus message acknowledgements in the app. Player position: UDP, only the newest matters. Logs: TCP if you need them for audit; UDP only if losing some is acceptable.

## Lesson 9. The TCP three-way handshake

**The question:** Before TCP sends anything, both sides must be ready. How do they check, and what does it cost you?

### Step 1. Check the line first

Think of the start of a phone call:

1. "Hello, can you hear me?"
2. "Yes. Can you hear me?"
3. "Yes."

Now both sides know that **both** directions work. TCP does exactly this.

> **New word: handshake.** The short exchange at the start of a connection.

### Step 2. The three messages have names

| Phone call | TCP name |
| --- | --- |
| "Can you hear me?" | SYN |
| "Yes. Can you hear me?" | SYN-ACK |
| "Yes." | ACK |

You know ACK already: "I got it". **SYN** is short for synchronise. In it, each side also says which number it will start counting its data from.

![TCP connection opening with SYN, SYN-ACK, ACK and closing with FIN and ACK](images/tcp-handshake.png)

For now, look only at the top half, down to ESTABLISHED. That word means the connection is ready. The bottom half is the goodbye: **FIN** means "I have finished".

### Step 3. Saying hello costs one round trip

Asha's phone must wait for "yes" before it can send the order. From Mumbai to Virginia that is about 200 ms, and no useful data has moved yet.

If you hang up after every question and call again, you pay this each time.

### Step 4. So do not hang up

Keep the line open and ask the next question on it.

> **New words: keep-alive and connection pool.** Keep-alive means leaving a connection open for the next request. A connection pool is a small group of open connections, shared by all your requests.

This is why your PostgreSQL client has a pool. Opening a database connection needs the TCP hello, usually an encryption step, and a login. A pool pays that once, not on every query.

**The rule: create the pool once, when the app starts. Never create it inside a request handler.**

### Pause and check

- Why are three messages needed, and not two?
- The round trip is 100 ms. What does the hello cost?
- What does a connection pool save you?

* Answers

  With two, the server would not know whether its own message had arrived. 100 ms. The setup cost on every request after the first.

### Go deeper

**Errors now make sense.** These four appear in real logs. Each one tells you how far the call got:

| Error | Meaning | Look at |
| --- | --- | --- |
| `ECONNREFUSED` | Host reached, nothing listening on that port | Is the process running? Correct port? |
| `ETIMEDOUT` on connect | No reply to SYN | Firewall, security group, wrong IP |
| `ECONNRESET` | Peer ended the connection abruptly | Crash, idle timeout, proxy |
| `ENOTFOUND` | The name did not resolve | DNS |

In phone terms: `ENOTFOUND` is "no such contact". `ETIMEDOUT` is "it rings and nobody answers". `ECONNREFUSED` is "someone rejected the call at once". `ECONNRESET` is "the line was cut while talking". That sudden cut is a packet called **RST**, reset.

**Measure it yourself.** This makes the same request twice. The first pays for the setup. The second reuses the line:

```js
// reuse.mjs: compare a cold and a warm request
import https from 'node:https';

const agent = new https.Agent({ keepAlive: true, maxSockets: 50 });

function timed(url) {
  return new Promise((resolve, reject) => {
    const start = performance.now();
    const t = {};
    const mark = (name) => { t[name] = Math.round(performance.now() - start); };

    const req = https.get(url, { agent }, (res) => {
      mark('firstByte');
      res.resume();
      res.on('end', () => resolve({ reused: req.reusedSocket, ...t }));
    });
    req.on('socket', (s) => {
      if (!s.connecting) return; // already open, nothing to set up
      s.once('lookup', () => mark('dns'));
      s.once('connect', () => mark('tcp'));
      s.once('secureConnect', () => mark('tls'));
    });
    req.on('error', reject);
  });
}

console.log('cold', await timed('https://example.com/'));
console.log('warm', await timed('https://example.com/'));
agent.destroy();
```

The numbers are milliseconds since the start. The second line should say `reused: true`, with no DNS, TCP or TLS time at all. `fetch` in Node.js reuses connections already. Older versions and custom agents may not.

**A real production bug: random 502 errors.** A load balancer keeps connections to your app open and reuses them. Now suppose:

- Your app hangs up after 5 quiet seconds.
- The load balancer believes the line is good for 60 seconds.

Sometimes the load balancer speaks just as your app hangs up. The request is lost and the user sees a 502. It happens rarely and looks random, so it is hard to find.

The fix: **your app must wait longer than the load balancer.** AWS gives the [same advice](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/edit-load-balancer-attributes.html). Its load balancer waits 60 seconds by default, so we choose 65:

```ts
// main.ts, after app.listen()
const server = app.getHttpServer();
server.keepAliveTimeout = 65_000; // longer than the load balancer's 60 s
server.headersTimeout = 66_000;
```

Set this yourself, because the default has differed between [Node.js](https://nodejs.org/api/http.html) versions.

**The trade-off.** Open connections save time, but each one uses memory on both sides. Give a pool a maximum size, and a maximum age so that old connections are replaced.

### Words you now know

| Word | In one line |
| --- | --- |
| Handshake | Checking the line before talking |
| SYN, SYN-ACK, ACK | The three hello messages |
| FIN | "I have finished" |
| RST | The line was cut suddenly |
| Keep-alive | Leaving the line open |
| Connection pool | Open connections, shared by all requests |

**Common mistakes**

- Creating a new database client or HTTP agent inside a request handler.
- Making the pool huge. One hundred app instances with 50 connections each is 5,000, far more than PostgreSQL handles well. Phase 2 covers sizing.
- Setting no connect timeout. Operating systems may retry SYN for over two minutes.

**Interview questions**

- Beginner: Name the three packets and their purpose.

  SYN: the client asks to connect and sends its starting sequence number. SYN-ACK: the server confirms and sends its own. ACK: the client confirms the server's number. Both now know that both directions work.
- Intermediate: What is a SYN flood?

  An attacker sends many SYN packets and never completes the handshake, filling the server's queue of half-open connections. SYN cookies let the server avoid storing state until the final ACK. In practice a cloud load balancer or DDoS service absorbs it.
- Advanced: A service calls another region, 150 ms away, opening a new TLS 1.3 connection each time. What is the minimum latency, and how would you reduce it?

  TCP, TLS and the request each take one round trip, so 450 ms plus server time. Connection reuse brings it to about 150 ms. To go lower, remove the cross-region call: replicate the data locally, cache it, or make the work asynchronous.

**Exercise.** Your app calls a service 40 ms away 25 times, one after another, with no connection reuse and TLS 1.3. Server time is 5 ms per call. Compute the total. Then compute it with reuse, and with one batch call that takes 20 ms on the server.

- Sample answer

  No reuse: 25 × (3 × 40 + 5) = 3,125 ms. With reuse: 80 ms of setup once, then 25 × 45 = 1,125 ms, or 1,205 ms in total. One batch call on a warm connection: 40 + 20 = 60 ms. Reuse helps, but removing round trips helps most.
