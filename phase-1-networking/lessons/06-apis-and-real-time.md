# APIs and real time: REST and WebSockets

REST fits when the client asks and the server answers. WebSockets fit when either side may speak at any moment. The second choice makes your servers stateful, and that is its real cost.

## Lesson 16. REST API fundamentals

**The question:** You have built many REST APIs. But what makes an API "REST", and why did this style win?

### Step 1. The problem before REST

Imagine that every shop in your city had its own language. In one you say `getOrder`, in the next `fetchOrderData`, in the third `doOrder2`. You must learn each shop from the beginning.

Old APIs were like this.

### Step 2. The idea: things and a few actions

A library works the same way everywhere. Every book has a shelf number. The actions are few: look, borrow, return.

> **New word: resource.** A thing with its own URL. `/orders/42` is a resource. The URL is its shelf number.

The actions are the HTTP methods you know: GET, POST, PATCH, DELETE. So:

- `GET /orders/42`: show me order 42
- `DELETE /orders/42`: remove order 42

Now guess how to read product 7. You can already do it, without any documentation. **That is why REST won.**

> **New word: REST.** A style of API built on resources and the standard HTTP actions. It is a style, not a library or a strict law.

### Step 3. You send a picture of the thing, not the thing

The library gives you a copy, not its internal records. Your API should do the same. One order in JSON may come from three tables, and some columns must stay hidden.

> **New word: representation.** The JSON you return. It is a view of the resource, not the database row.

**The rule: never return the database object directly.** Otherwise, the day you add a column `internal_notes`, every customer can read it.

### Step 4. The rules behind REST

REST has six rules. You have met most of them already. Read the last column, as it shows what each rule gives you:

| Constraint | Meaning | What you gain |
| --- | --- | --- |
| Client-server | Separate interface from data | Each side evolves alone |
| Stateless | Each request is complete | Any server can answer, so you can scale out |
| Cacheable | Responses say if they may be reused | Less load, faster reads |
| Uniform interface | Resources, methods, standard codes | Predictable APIs, generic tools |
| Layered system | Client cannot tell who answers | Add a CDN or gateway freely |
| Code on demand (optional) | Server may send code | Rarely matters for APIs |

The most important one is **stateless**, from Lesson 10. This picture shows why:

![REST request through a gateway to any API instance and its tables](images/rest-stateless.png)

See the words "Any API instance". An **instance** is one running copy of your app. Since none of them remembers the client, any copy can answer.

### Step 5. Good URLs and bad URLs

URLs are **names of things**, so use nouns. The action is already in the method:

| Goal | Good | Avoid |
| --- | --- | --- |
| List with filter | `GET /orders?status=paid` | `GET /getPaidOrders` |
| Read one | `GET /orders/42` | `GET /order?id=42` |
| Create | `POST /orders` | `POST /orders/create` |
| Change part | `PATCH /orders/42` | `POST /updateOrder` |
| Belongs to | `GET /customers/7/orders` | Three or more nested levels |
| Business action | `POST /orders/42/cancellation` | `PATCH` with a secret rule on `status` |

The last row is where people get stuck. Cancelling an order is more than changing one field. It may return money and stop a delivery. So treat the cancellation as a thing of its own, and create it: `POST /orders/42/cancellation`. Many teams write `POST /orders/42/cancel`, and that is fine too. **Being consistent matters more than being perfect.**

### Pause and check

- Fix this URL: `POST /createProduct`.
- Why should you not return the database row directly?
- Asha changes the URL from `/orders/42` to `/orders/43`, which belongs to Ravi. What must your API do?

* Answers

  `POST /products`. New or secret columns would become public. It must check the owner and refuse. Being logged in is not enough.

### Go deeper

**A full NestJS controller.** Look for three things: the owner check inside the query, the `OrderResponse.from` mapping, and the 202 for cancelling. 202 means "accepted, the work continues in the background":

```ts
// orders.controller.ts
import {
  Body, Controller, Get, HttpCode, NotFoundException,
  Param, ParseIntPipe, Post, Query, Res,
} from '@nestjs/common';
import type { Response } from 'express';

@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  list(@Query() query: ListOrdersDto, @CurrentUser() user: AuthUser) {
    return this.orders.list(user.id, query); // { data: [...], nextCursor }
  }

  @Get(':id')
  async get(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    // Filter by owner in the query itself, not afterwards
    const order = await this.orders.findForUser(id, user.id);
    if (!order) throw new NotFoundException();
    return OrderResponse.from(order); // never return the database entity
  }

  @Post()
  async create(
    @Body() dto: CreateOrderDto,
    @CurrentUser() user: AuthUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    const order = await this.orders.create(user.id, dto);
    res.location(`/orders/${order.id}`);
    return OrderResponse.from(order);
  }

  @Post(':id/cancellation')
  @HttpCode(202) // refund continues in the background
  cancel(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.orders.requestCancellation(id, user.id);
  }
}
```

`CurrentUser`, the DTOs and `OrderResponse` are classes you write yourself. (A DTO, data transfer object, describes the shape of incoming data.)

Why does someone else's order return 404 and not 403? Because 403 would reveal that the order exists.

**Use one shape for all errors.** Then the frontend needs only one piece of code to handle them. There is a standard for this, RFC 9457:

```json
{
  "type": "https://api.shop.com/problems/out-of-stock",
  "title": "Product is out of stock",
  "status": 409,
  "detail": "Only 2 units of product 42 remain",
  "instance": "/orders/attempts/9f3c"
}
```

**Where REST is weak.** Asha's home screen needs her name, her cart and today's offers.

- You need only her name, but `/users/7` returns 40 fields. This is **over-fetching**.
- You need three things, so you make three calls. This is **under-fetching**. On a slow mobile network, it hurts most.

One solution is a **backend for frontend**, or BFF: one special endpoint, such as `GET /home-screen`, that collects everything that screen needs.

**A rule you may hear about.** Strict REST says each response should include links to the next possible actions. The name is **HATEOAS**. Few real APIs do it fully, and that is fine.

**When to use REST:** for public APIs and most business systems. Choose something else when the server must speak first, which is the next lesson.

### Words you now know

| Word | In one line |
| --- | --- |
| Resource | A thing with its own URL |
| REST | Resources plus standard HTTP actions |
| Representation | The JSON view you return |
| Instance | One running copy of your app |
| DTO | Describes the shape of incoming data |
| Over-fetching | Getting more than you need |
| Under-fetching | Needing several calls for one screen |
| BFF | One endpoint made for one screen |

**Common mistakes**

- Mirroring tables as endpoints. Clients then have to know your schema and business rules.
- Returning unlimited lists. The endpoint works with 100 rows and fails with a million. Page from day one.
- Checking that a user is logged in, but not that the order is theirs. Broken object-level access is among the most common serious API flaws.
- Making five calls in sequence from the browser when one tailored endpoint would do.

**Interview questions**

- Beginner: What makes an API RESTful?

  Resources identified by URLs, standard HTTP methods and status codes, stateless requests, and responses that declare whether they can be cached. JSON is common but not required.
- Intermediate: Why does statelessness matter for scaling?

  If no server remembers the client, a load balancer can send each request anywhere. You can add servers, replace them or lose one without breaking users. The state moves to a shared store such as PostgreSQL or Redis.
- Advanced: A mobile home screen needs user, cart, offers and recommendations. It makes four calls and is slow. What do you propose?

  Measure first. If calls are sequential, run them together. If the round trip dominates, add a backend-for-frontend endpoint that gathers them inside the data centre, where calls take about a millisecond. Give each part its own timeout and return partial data when recommendations fail. Trade-off: one more component, and shared parts such as offers are no longer cached separately at the CDN.

**Exercise.** Design endpoints for a ride app: request a ride, see its status, driver accepts, cancel, rate the driver. Give method, URL and success code.

- Sample answer

  `POST /rides` 201 with an idempotency key. `GET /rides/:id` 200. `POST /rides/:id/acceptance` 200, or 409 if another driver was first. `POST /rides/:id/cancellation` 200. `PUT /rides/:id/rating` 200, where PUT is natural because a ride has one rating and repeating it is harmless. The 409 matters most: two drivers will press Accept at the same moment.

## Lesson 17. WebSockets

**The question:** Asha's food is on the way. How can the server tell her "your rider has arrived", if only the client may start a conversation?

### Step 1. The simple way: keep asking

A child in a car asks every minute: "Are we there yet?" "No." "Are we there yet?" "No."

> **New word: polling.** Asking again and again, at a fixed interval.

It works, and it is simple. But with 100,000 users asking every 2 seconds, your server gets 50,000 requests per second. Most answers are "nothing new".

### Step 2. The better way: keep the phone line open

Instead of hanging up, both stay on the line. Now either side can speak at any time.

> **New word: WebSocket.** A connection that stays open, where both client and server can send messages whenever they like.

### Step 3. There is something in between

For the rider's location, only the **server** needs to speak. Asha just listens, like a radio.

> **New word: SSE.** Server-Sent Events. One long HTTP response that never ends. The server keeps adding messages to it.

AI chat apps often use SSE to show an answer word by word.

The choices, from simple to powerful:

| Technique | How | Direction | Good for |
| --- | --- | --- | --- |
| Short polling | Ask every N seconds | Client asks | Rare updates, such as job status |
| Long polling | Server holds the request until there is news | Client asks | Fallback |
| Server-Sent Events (SSE) | One HTTP response that never ends | Server to client | Notifications, live scores, AI text streaming |
| WebSocket | Upgraded connection | Both ways | Chat, games, shared editing |

**How to choose:** are a few seconds of delay fine? Poll. Does only the server speak? SSE. Do both speak often? WebSocket.

### Step 4. How a WebSocket begins

It begins as a normal HTTP request. Then both sides agree to switch:

![WebSocket upgrade, frames, ping, pong and close](images/websocket-frames.png)

- First the client asks: "Can we switch to WebSocket?" This is the **upgrade**.
- The server answers with code **101**: "Yes, switching."
- After the yellow note, it is no longer HTTP. Each small message is called a **frame**.
- **Ping** and **pong** mean "Are you still there?" and "Yes".

Why ping? If Asha's phone loses signal in a lift, it cannot say goodbye. Without ping, your server believes she is online for a long time. This regular check is a **heartbeat**.

### Step 5. The hard part: two servers

Asha and Ravi are chatting. Asha's open line goes to server 1. Ravi's goes to server 2. Asha writes "hello". Server 1 receives it, but **has no line to Ravi**.

Do you see the difference from Lesson 13? There we moved sessions to Redis. But you cannot put an open phone line into Redis. It belongs to one server.

> **New word: stateful.** The opposite of stateless: the server holds something that belongs to one user.

The solution is an announcement system that all servers listen to:

![Two WebSocket servers exchanging messages through Redis Pub/Sub](images/websocket-pubsub.png)

1. Server 1 saves the message in the database.
2. Server 1 announces it.
3. Every server hears it. Server 2 has Ravi's line, so it passes the message to him.

> **New word: Pub/Sub.** Publish and subscribe. One side announces, and everyone who is listening hears it. Redis can do this.

### Pause and check

- Live cricket score, server to user only. What would you choose?
- Why does a WebSocket server need a heartbeat?
- Why can't you move an open connection into Redis?

* Answers

  SSE, or even polling if a few seconds of delay is fine. To find connections that died silently. Because it is a live line between one client and one machine, not data.

### Go deeper

**A real chat server that works with many copies.** Find three parts in the code: `publish` announces, `subscribe` listens, and `heartbeat` removes dead lines:

```js
// chat.mjs: npm i ws redis
import { WebSocketServer, WebSocket } from 'ws';
import { createClient } from 'redis';

const pub = createClient({ url: process.env.REDIS_URL });
const sub = pub.duplicate(); // a subscribed connection is dedicated to that job
pub.on('error', console.error);
sub.on('error', console.error);
await Promise.all([pub.connect(), sub.connect()]);

const wss = new WebSocketServer({
  port: Number(process.env.PORT ?? 8082),
  maxPayload: 64 * 1024, // refuse huge messages
});

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
  ws.on('error', console.error);
  ws.on('message', (data) => {
    // Real app: authenticate, validate and save to the database first
    pub.publish('room:1', data.toString()).catch(console.error);
  });
});

await sub.subscribe('room:1', (message) => {
  for (const ws of wss.clients) {
    if (ws.readyState !== WebSocket.OPEN) continue;
    if (ws.bufferedAmount > 1_000_000) { ws.terminate(); continue; } // too slow
    ws.send(message);
  }
});

// Remove connections that died without saying goodbye
const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) { ws.terminate(); continue; }
    ws.isAlive = false;
    ws.ping();
  }
}, 30_000);
wss.on('close', () => clearInterval(heartbeat));
```

Start it twice, on ports 8082 and 8083. Connect one client to each. A message sent to one appears on both.

**What if Ravi's phone is off?** Redis Pub/Sub is like a radio: if you were not listening, you missed it. So a chat app must do more:

1. Give every message its own ID.
2. Save it in the database **before** telling Asha "sent".
3. When Ravi returns, his app says "my last message was 1057". The server sends everything newer.
4. If a message comes twice, the app sees the same ID and ignores it.

**The WebSocket is only the fast road. The database is the truth.**

**What happens when a server restarts?** Its 50,000 users are cut off, and all of them reconnect in the same second. That can bring down the next server as well. This is a **thundering herd**. The solution is one you know: backoff and jitter, from Lesson 11.

**What you gain and what you pay:**

| You gain | You pay |
| --- | --- |
| Delivery in milliseconds | Memory for every connected user, even idle ones |
| Tiny per-message overhead | Stateful servers: deploys disconnect people |
| Both sides can start | You build reconnects, acknowledgements and ordering |
|  | No HTTP caching, status codes or standard retries |

**Advice for real projects:** begin with the simplest option that works. Many "real-time" features are fine with polling or SSE.

### Words you now know

| Word | In one line |
| --- | --- |
| Polling | Asking again and again |
| SSE | The server keeps speaking, the client listens |
| WebSocket | Both can speak at any time |
| Upgrade | Switching from HTTP to WebSocket |
| Frame | One small WebSocket message |
| Heartbeat | Regular "are you still there?" |
| Stateful | The server holds something for one user |
| Pub/Sub | One announces, all listeners hear |
| Thundering herd | Everyone reconnects at once |

**Common mistakes**

- Having no heartbeat. Dead mobile connections look open for many minutes, and you count ghosts as online.
- Reconnecting immediately. If a server with 50,000 clients restarts, they all return at once. This is a **thundering herd**. Use exponential backoff with random jitter.
- Skipping the `Origin` check. Browsers do not apply CORS to WebSockets, yet they may send cookies. Another site could open a socket as your user.
- Putting long-lived tokens in the URL, where they get logged. Use the cookie, or a single-use ticket that expires in seconds.

**Interview questions**

- Beginner: How does a WebSocket start?

  As an HTTP GET with an `Upgrade: websocket` header. The server answers 101 Switching Protocols, and the same TCP connection then carries WebSocket frames.
- Intermediate: WebSocket or SSE for live cricket scores?

  SSE. Data flows one way, it is plain HTTP, and browsers reconnect automatically. If a five-second delay is fine, polling a CDN-cached endpoint is simpler still and scales to millions at very low cost.
- Advanced: How do you deploy a new version with 200,000 open connections?

  Remove one server at a time from the load balancer so it gets no new connections. Ask its clients to reconnect, spread over a few minutes, then close the rest. Clients use jittered backoff and resume from their last message ID, so nothing is lost. Keep spare capacity, since other servers absorb the load. Separating thin connection servers from business logic means you rarely deploy the stateful part.

**Exercise.** A delivery app shows the rider moving on a map. There are 20,000 active orders, riders report every 4 seconds, and each order has one viewer. Choose a technique for each direction and estimate message rates.

- Sample answer

  Rider to server: 20,000 / 4 = 5,000 updates per second. HTTP POST works; a WebSocket saves battery and overhead if the rider app already has one. Server to customer: also 5,000 per second, one way, so SSE fits. Keep only the latest position in Redis with an expiry, and write sampled points to the database. Losing one update is fine because the next arrives in 4 seconds, so no acknowledgements are needed here.
