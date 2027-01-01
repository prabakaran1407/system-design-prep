# HTTP: lifecycle, methods, headers, sessions

You use HTTP daily. This tab covers the part frameworks hide: proxies, caches and retry logic act on your methods, status codes and headers without ever asking your code.

## Lesson 10. The HTTP request and response lifecycle

**The question:** The line is open. What exactly does Asha's app say, and what happens until she sees the answer?

### Step 1. HTTP is a form with fixed places

At a bank counter you fill in a form. What you want goes at the top, details go in the boxes, and papers are attached. The clerk does not guess, because everything has its place.

> **New words: request and response.** The request is the form the client sends. The response is what the server sends back.

This is a real HTTP request. It is just text:

```http
POST /orders HTTP/1.1
Host: api.shop.com
Content-Type: application/json
Content-Length: 26
Authorization: Bearer eyJ...

{"productId":42,"qty":100}
```

### Step 2. Read it line by line

- **First line:** what you want. `POST` is the action, `/orders` is the place.
- **Next lines:** details about the request. These are the headers of HTTP.
- **Empty line:** "the details end here".
- **After that:** the attached paper. This is the **body**, your JSON.

The response has the same shape. Only its first line is different: it gives the result, such as `HTTP/1.1 200 OK`.

### Step 3. The server forgets you each time

After answering, HTTP remembers nothing about Asha. Her next request must again say who she is.

> **New word: stateless.** Keeping no memory between requests.

This sounds bad, but it is very useful. If no server remembers Asha, then **any** server can answer her next request. So you can add ten more servers easily.

### Step 4. The full journey

You already know the first steps from earlier lessons:

![Nine steps of an HTTP request from browser to response](images/http-lifecycle.png)

- Steps 1 and 2 are Lessons 7 to 9, plus encryption (TLS), which is Lesson 15.
- Steps 3 and 4 are helpers in front of your app. A CDN holds copies, and a load balancer picks a server.
- Steps 5 to 8 are your NestJS app.
- Step 9 is the trip back.

**When someone says "the API is slow", walk these nine steps and ask: which one?**

### Step 5. The order inside NestJS

Step 6 in the picture has its own order. You have used these parts. Now fix the order in your mind, like entering an office building:

| Order | Part | In the office |
| --- | --- | --- |
| 1 | Middleware | The main door: everyone passes |
| 2 | Guard | Security: are you allowed in? |
| 3 | Interceptor | Notes your entry time |
| 4 | Pipe | Checks that your form is filled in correctly |
| 5 | Handler | The person you came to meet |
| 6 | Interceptor again | Notes your exit time |

If something goes wrong after the main door, an **exception filter** turns the error into a proper response.

Notice that the guard comes **before** the pipe. So a guard must not trust the body, as nobody has checked it yet.

### Pause and check

- What does the empty line in an HTTP request mean?
- Why does stateless make it easy to add servers?
- Which runs first: a guard or a pipe?

* Answers

  The headers are finished and the body follows. Any server can answer any request, as none holds private memory of the user. The guard.

### Go deeper

**Three versions of HTTP.** The meaning is the same in all three. Only the way of carrying it changed, mainly to send many requests at once:

|  | HTTP/1.1 | HTTP/2 | HTTP/3 |
| --- | --- | --- | --- |
| Format | Text | Binary frames | Binary frames |
| Transport | TCP | TCP | QUIC over UDP |
| Requests per connection | One at a time in practice | Many at once | Many at once |
| Loss stalls | That connection | All streams | Only the affected stream |
| Header compression | No | HPACK | QPACK |

**Stream** here means one request and its response. **HPACK** and **QPACK** are ways to shrink headers. You need only recognise the names.

Your NestJS code does not change between versions. Usually the CDN or load balancer speaks the newer one to users and HTTP/1.1 to your app.

**Build one by hand.** This server uses no HTTP library. It reads the text, splits it and writes text back. Do it once, and HTTP stops being magic:

```js
// raw-http.mjs: HTTP by hand. For learning only, as it assumes headers arrive in one chunk.
import net from 'node:net';

net.createServer((socket) => {
  socket.on('error', () => {});
  socket.once('data', (buf) => {
    const [head] = buf.toString().split('\r\n\r\n');
    const [requestLine, ...headers] = head.split('\r\n');
    const [method, path, version] = requestLine.split(' ');
    console.log({ method, path, version, headers });

    const body = JSON.stringify({ method, path });
    socket.end(
      'HTTP/1.1 200 OK\r\n' +
      'Content-Type: application/json\r\n' +
      `Content-Length: ${Buffer.byteLength(body)}\r\n` +
      'Connection: close\r\n' +
      '\r\n' + body,
    );
  });
}).listen(8080);
```

Run it, then try `curl -i localhost:8080/orders/42` in another terminal. In the code, `\r\n` is how HTTP writes the end of a line.

**See where time goes on a real site:**

```bash
curl -s -o /dev/null https://example.com \
  -w 'dns %{time_namelookup}\ntcp %{time_connect}\ntls %{time_appconnect}\nfirst byte %{time_starttransfer}\ntotal %{time_total}\n'
```

Each number is seconds **since the start**, so subtract to find each part:

- `tcp` minus `dns` is one round trip. Large means the server is far away.
- `first byte` minus `tls` is one round trip plus the server's work. Large usually means slow code or a slow query.

**The trade-off.** HTTP is simple, easy to read and easy to scale. The price is that details repeat on every request, and the server can never speak first. Lesson 17 solves that second problem.

### Words you now know

| Word | In one line |
| --- | --- |
| Request / response | The form sent / the answer returned |
| Body | The data attached to it |
| Stateless | No memory between requests |
| First byte | When the answer begins to arrive |
| Exception filter | Turns an error into a proper response |

**Common mistakes**

- Measuring only handler time. Users also wait for DNS, TLS, queues and downloads.
- Using `string.length` for `Content-Length`. It counts characters, not bytes, and breaks on Hindi text or emoji.
- Setting no timeouts on outgoing calls. Use `AbortSignal.timeout(3000)` with `fetch`.

**Interview questions**

- Beginner: What does it mean that HTTP is stateless?

  The protocol keeps no memory between requests. Each must carry its own context, such as a cookie or token. Applications add state on top.
- Intermediate: What happens when you type a URL and press Enter?

  Parse the URL, check the cache, resolve DNS, open TCP, negotiate TLS, send the request, pass through CDN and load balancer, run the app, return HTML. The browser parses it, fetches linked assets over the same connection, then renders. Strong answers add which steps are skipped on a repeat visit.
- Advanced: p99 latency is 3 s at the load balancer, but the app logs 80 ms. Where is the time?

  Outside the handler. Candidates: requests waiting because the event loop is blocked, time connecting to the app, slow uploads before the handler starts, large responses to slow clients, and proxy retries. Measure event loop delay, compare proxy connect and response times, and propagate a trace ID.

**Exercise.** `curl` reports dns 0.004, tcp 0.190, tls 0.380, first byte 1.900, total 1.950. Where is the main problem? What would you do first?

- Sample answer

  Round trip is about 186 ms, from dns to tcp. TLS adds another 190. First byte came 1.52 s after TLS, of which about 0.19 is travel, so the server spent about 1.33 s. Trace the handler and its queries first. Distance is the second problem, and a CDN or nearer region would help there.

## Lesson 11. HTTP methods and status codes

**The question:** You use GET, POST, 200 and 404 daily. Why do the exact choices matter so much?

### Step 1. Others read your request too

Between Asha and your server stand browsers, CDNs and load balancers. They cannot understand your JSON. They look only at two things: the **method** (GET, POST) and the **status code** (200, 404).

From these they decide: May I save a copy? May I try again? Did it work?

So a wrong choice makes **them** do the wrong thing, even if your own code is perfect.

### Step 2. Some requests only look

Reading a menu does not change the restaurant.

> **New word: safe.** The request only reads. It changes nothing. GET is safe.

That is why a GET must never delete or change data. Browsers and search engines open GET links by themselves.

### Step 3. Some requests can be repeated without harm

Press a lift button once or five times, and one lift comes. But press "buy" on a vending machine five times, and you pay for five drinks.

> **New word: idempotent.** Doing it many times gives the same final state as doing it once. (Say: eye-dem-POH-tent.)

- "Set my address to Pune" is idempotent. Repeat it, and the address is still Pune.
- "Add 100 rupees" is not. Repeat it, and you have 200.

This matters because of the timeout problem from Lesson 3. When you get no answer, may you try again? **If the request is idempotent, yes.**

### Step 4. Which method is which

Look mainly at the "Idempotent" column:

| Method | Purpose | Safe | Idempotent | Response cacheable |
| --- | --- | --- | --- | --- |
| GET | Read | Yes | Yes | Yes |
| HEAD | Read headers only | Yes | Yes | Yes |
| OPTIONS | Ask what is allowed (CORS) | Yes | Yes | No |
| PUT | Replace entirely | No | Yes | No |
| DELETE | Remove | No | Yes | No |
| POST | Create or run an action | No | No | Rarely |
| PATCH | Change part | No | Not guaranteed | Rarely |

Notice **POST: not idempotent**. This is the dangerous one, and Step 6 shows how to make it safe.

### Step 5. Status codes: the first digit says whose problem it is

| Starts with | Meaning |
| --- | --- |
| 2 | It worked |
| 3 | Look somewhere else, or use your saved copy |
| 4 | The **client** made a mistake |
| 5 | The **server** side failed |

Monitoring tools count the 5s to decide whether to wake someone at night. So a user's typing mistake should be a 4, never a 5.

Two pairs that people mix up:

- **401** is "I do not know who you are". **403** is "I know you, and you may not".
- **502** is "your app gave a broken answer, or none". **504** is "your app took too long".

Use this as a reference. Do not memorise it in one day:

| Code | Meaning | Use it when |
| --- | --- | --- |
| 200 OK | Success | Reads and updates with a body |
| 201 Created | New resource | POST created something; add `Location` |
| 202 Accepted | Queued, not finished | Background jobs |
| 204 No Content | Success, no body | DELETE |
| 301 / 308 | Moved permanently | 308 keeps the method |
| 302 / 307 | Moved temporarily | 307 keeps the method |
| 304 Not Modified | Your cached copy is valid | ETag matches |
| 400 Bad Request | Malformed or invalid input | Validation failed |
| 401 Unauthorized | Not authenticated | Missing or expired login |
| 403 Forbidden | Authenticated, not allowed | Wrong role |
| 404 Not Found | No such resource | Also used to hide existence |
| 409 Conflict | Clashes with current state | Duplicate email |
| 412 Precondition Failed | `If-Match` did not match | Someone else edited first |
| 422 Unprocessable Content | Well-formed but breaks a rule | Optional alternative to 400 |
| 429 Too Many Requests | Rate limited | Add `Retry-After` |
| 500 | Bug in your app | Unhandled error |
| 502 Bad Gateway | Proxy got a bad answer or none | App crashed or closed the connection |
| 503 Service Unavailable | Temporarily unable | Overload, maintenance |
| 504 Gateway Timeout | Proxy gave up waiting | App too slow |

### Step 6. Make "Pay" safe to repeat

Asha taps Pay. Her train enters a tunnel. The server takes the money, but the answer never reaches her. The app tries again. Does she pay twice?

The solution is the one from Lesson 3: a unique ID for this purchase, the **idempotency key**.

1. The app creates an ID, such as `abc-123`, when the checkout screen opens.
2. It sends `abc-123` with the request.
3. On a retry, it sends `abc-123` **again**, not a new one.
4. The server sees that it already has `abc-123`, and returns the first order.

### Pause and check

- Is "delete order 42" idempotent?
- A user sends a negative quantity. Should you return a 4xx or a 5xx?
- The app makes a new key on each retry. What goes wrong?

* Answers

  Yes. After one delete or five, order 42 is gone. The second reply may be 404, but the final state is the same. A 4xx, because it is the client's mistake. The server sees two different purchases, and charges twice.

### Go deeper

**When should a client try again?** This picture answers it:

![Decision tree for retrying a failed request](images/retry-decision.png)

Two terms in it are new. **Backoff** means waiting longer after each failure: 1 second, then 2, then 4. **Jitter** means adding a small random time, so thousands of clients do not all return at the same moment.

**The payment solution in code.** The controller asks for the key. The database makes sure it is used only once:

```ts
// orders.controller.ts
import { BadRequestException, Body, Controller, Headers, Post } from '@nestjs/common';

@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Post() // Nest answers 201 for POST by default
  create(@Headers('idempotency-key') key: string, @Body() dto: CreateOrderDto) {
    if (!key) throw new BadRequestException('Idempotency-Key header is required');
    return this.orders.createOnce(key, dto);
  }
}
```

```sql
-- Keys belong to a user, so one user can never replay another's order
ALTER TABLE orders ADD CONSTRAINT orders_idem UNIQUE (user_id, idempotency_key);

INSERT INTO orders (user_id, idempotency_key, total)
VALUES ($1, $2, $3)
ON CONFLICT (user_id, idempotency_key) DO NOTHING
RETURNING *;
-- No row returned means it already exists: SELECT it and return that order.
```

**Why let the database decide?** Suppose your code first checks "does this key exist?" and then inserts. Two retries can arrive together. Both check, both see nothing, and both insert. This is a **race condition**. A **unique constraint** is a database rule that a value may appear only once. It allows exactly one insert, even when two arrive at the same time.

**Something new in 2026.** A method called QUERY became a standard in June 2026, as [RFC 10008](https://datatracker.ietf.org/doc/html/rfc10008). It is like GET but with a body, for complex searches. Check that your tools support it before using it.

**The trade-off.** Exact codes help clients and alerts, but too many confuse people. Choose about a dozen and use them the same way everywhere.

### Words you now know

| Word | In one line |
| --- | --- |
| Safe | Only reads |
| Idempotent | Repeating it does no extra harm |
| Idempotency key | Same ID on a retry, so work is done once |
| Backoff | Wait longer after each failure |
| Jitter | A little random waiting |
| Race condition | Two things at once give a wrong result |
| Unique constraint | A value may appear only once |

**Common mistakes**

- Returning 200 with `{ "error": true }`. Monitors show green while users fail, and caches may store the error.
- Changing data in a GET. Crawlers, link previews and prefetching will trigger it.
- Returning 500 for bad input. It wakes people at night for a user's typo.
- Confusing 401 (who are you?) with 403 (I know you, and no).

**Interview questions**

- Beginner: What is the difference between PUT and PATCH?

  PUT replaces the whole resource, so omitted fields are removed or reset. PATCH changes only the fields you send. PUT is idempotent. PATCH may not be, for example "add 1 to quantity".
- Intermediate: What do 502, 503 and 504 each suggest?

  502: the proxy reached for the app and got an invalid or broken reply, so look for crashes and keep-alive mismatch. 503: no healthy server, or the app refuses work, so look at health checks and load. 504: the app accepted but did not answer in time, so look at slow queries and dependencies.
- Advanced: Why can automatic retries turn a small failure into an outage?

  Retries multiply load exactly when capacity is lowest. Three layers that each try three times can produce 27 calls for one request. Retry at one layer only, use backoff with random jitter, cap retries to a small share of traffic, and stop calling a failing service for a while. Phase 5 covers circuit breakers.

**Exercise.** Choose method and status: a user requests a 2 GB report that takes five minutes; a user edits an order that another user changed a moment ago; a client sends valid JSON with a negative quantity.

- Sample answer

  Report: `POST /reports` returns 202 with `Location: /reports/123`, and the client polls or is notified. Stale edit: `PATCH` with `If-Match` returns 412, or 409 if you compare versions in the body. Negative quantity: 400 or 422. Either is fine if you are consistent.

## Lesson 12. HTTP headers

**The question:** Ten thousand people open the same menu page. Must your server create it ten thousand times?

### Step 1. Headers are the label on the parcel

A parcel has a label: what is inside, who sent it, "keep cold", "use before Friday". The courier acts on the label and never opens the box.

HTTP headers are that label. You saw some in Lesson 10: `Content-Type: application/json` says what is inside.

There are many headers, but they fall into a few groups. Only look at the "Job" column for now:

| Job | Headers | Note |
| --- | --- | --- |
| Content | `Content-Type`, `Content-Length`, `Content-Encoding` | Encoding means compression: gzip, br |
| Negotiation | `Accept`, `Accept-Encoding`, `Accept-Language` | The client's wishes |
| Caching | `Cache-Control`, `ETag`, `If-None-Match`, `Vary`, `Age` | See below |
| Identity | `Authorization`, `Cookie`, `Set-Cookie` | Never log these |
| Proxy | `X-Forwarded-For`, `X-Forwarded-Proto`, `Forwarded` | Trust only from your own proxy |
| Security | `Strict-Transport-Security`, `Content-Security-Policy`, `X-Content-Type-Options` | The browser enforces them |
| Cross-origin | `Origin`, `Access-Control-Allow-Origin` | CORS, Phase 4 |
| Tracing | `traceparent`, `X-Request-Id` | Joins logs across services |

This lesson studies one group in depth: **caching**. It is the cheapest way to make a system fast.

### Step 2. Keep a copy, and say for how long

You know a cache from DNS: a saved copy. Web pages use the same idea. The label `Cache-Control: max-age=60` says "you may reuse this for 60 seconds".

During that minute, the browser does not contact your server at all. **The fastest request is the one that never happens.**

### Step 3. Who may keep the copy?

A copy can live in two places: in Asha's own browser, or in a CDN that serves everyone.

- The menu is the same for all. Let the CDN keep it: `public`.
- Asha's order list is only hers. Only her browser may keep it: `private`.

Get this wrong, and **another person sees Asha's orders**. This has happened to real companies.

### Step 4. When the copy gets old, ask "has it changed?"

After 60 seconds the copy is old. Perhaps the menu is still the same. Must we download it all again?

No. The server gives each version a short name, like `"v7"`. Later the browser asks: "I have v7. Is that still right?"

- Not changed: the server says **304**, with no body. Small and quick.
- Changed: the server sends the new menu and its new name.

> **New word: ETag.** The short name of a version. The browser sends it back in a header called `If-None-Match`.

![ETag revalidation returning 304 when unchanged and 200 when changed](images/etag-revalidation.png)

See the yellow note. For 60 seconds there is no network call at all. Only after that does the browser ask.

### Pause and check

- What does `max-age=300` mean?
- Should a bank statement be `public` or `private`?
- The server answers 304. Was the body sent?

* Answers

  Reuse the copy for five minutes. `private`, or better, `no-store`, which means "never keep a copy". No, the browser uses the copy it already has.

### Go deeper

**All the useful cache words.** Take care with the first two, as the names are confusing. `no-cache` **does** allow a copy, but it must be checked every time. `no-store` is the one that forbids copies:

| Directive | Meaning |
| --- | --- |
| `no-store` | Never keep a copy |
| `no-cache` | Keep it, but check with the server before each use |
| `private` | Only the user's browser may store it |
| `public` | Shared caches such as a CDN may store it |
| `max-age=60` | Fresh for 60 seconds |
| `s-maxage=600` | Overrides `max-age` for shared caches |
| `stale-while-revalidate=30` | May serve stale for 30 s while refreshing |
| `immutable` | Will never change |

**Stale** means old. `stale-while-revalidate` is clever: show the old copy at once, and fetch a new one in the background. A **shared cache** is one that serves many people, such as a CDN.

**A good plan for a Next.js shop:**

| Response | Header |
| --- | --- |
| `/static/app.9f3c1.js` | `public, max-age=31536000, immutable` |
| Product page for everyone | `public, max-age=0, s-maxage=60, stale-while-revalidate=300` |
| My orders | `private, no-cache` |
| Bank balance | `no-store` |

Why is it safe to keep the first file for a whole year? Look at its name: `app.9f3c1.js`. The strange part is a **hash**, a short code made from the file's content. New content gives a new name, so the browser sees a completely new file.

**ETags solve another problem too.** Two admins open product 42. Both see version 7. The first changes the price and saves. Then the second changes the name and saves, and his old form overwrites the new price. The first change is gone. This is a **lost update**.

The fix: when saving, the admin says "I am changing **version 7**", in a header called `If-Match`. If the product is already at version 8, the server refuses with 412, and he must reload first:

```ts
// products.controller.ts
@Patch(':id')
async update(
  @Param('id', ParseIntPipe) id: number,
  @Headers('if-match') ifMatch: string,
  @Body() dto: UpdateProductDto,
  @Res({ passthrough: true }) res: Response, // type from 'express'
) {
  if (!ifMatch) throw new HttpException('If-Match required', 428);
  const version = Number(ifMatch.replaceAll('"', ''));
  if (!Number.isInteger(version)) throw new BadRequestException('Invalid If-Match');

  // UPDATE products SET ..., version = version + 1
  // WHERE id = $1 AND version = $2 RETURNING *
  const updated = await this.products.updateIfVersion(id, version, dto);
  if (!updated) throw new PreconditionFailedException('Product changed, reload it');

  res.setHeader('ETag', `"${updated.version}"`);
  return updated;
}
```

This is called **optimistic locking**. It is optimistic because it expects no conflict, locks nothing, and only checks when saving.

**The trade-off.** Caching gives speed and saves money. You pay with old data. The longer a copy may live, the longer a mistake stays visible. So always ask: **how old may this data be before someone is hurt?** For a menu, one minute is fine. For a bank balance, zero.

### Words you now know

| Word | In one line |
| --- | --- |
| `max-age` | How many seconds a copy may be used |
| `public` / `private` | Anyone may keep it / only this browser |
| `no-store` | Never keep a copy |
| `no-cache` | Keep it, but check every time |
| ETag | The short name of a version |
| Stale | Old |
| Lost update | One save silently removes another |
| Optimistic locking | Check the version when saving |

**Common mistakes**

- Reading `no-cache` as "do not store". That is `no-store`.
- Letting a CDN cache a personalised response. One user then sees another's account. Use `private`, and never put `public` on anything behind a login.
- Trusting `X-Forwarded-For` from anyone. A client can send a fake one. Configure the exact number of proxies you run.
- Forgetting `Vary: Accept-Encoding` or `Vary: Origin`, so a cache serves the wrong variant.

**Interview questions**

- Beginner: What is the difference between Content-Type and Accept?

  `Content-Type` describes the body being sent in this message. `Accept` says which formats the client would like back.
- Intermediate: Does a 304 make a request free?

  No. It saves the body's bandwidth but still costs a round trip and often a database read to compute the ETag. A fresh `max-age` copy costs nothing. Use both: a short `max-age`, then revalidation.
- Advanced: After a deploy, some users see a blank page with 404s for JavaScript files. Why?

  Their cached HTML points to old hashed files that the deploy deleted. Serve HTML with `no-cache`, keep old assets for days after each deploy, and have the app reload when a chunk fails to load.

**Exercise.** Write `Cache-Control` for: a live cricket score that may be five seconds old and is read by two million people; a user's medical report PDF; a company logo at `/logo.png` with no hash in its name.

- Sample answer

  Score: `public, max-age=2, s-maxage=3`. The two caches can add up, so together they stay within five seconds. The CDN absorbs nearly all reads, with each location asking the origin only every few seconds. Report: `private, no-store`. Logo: `public, max-age=3600, stale-while-revalidate=86400`, because without a hash you cannot safely cache it for a year.

## Lesson 13. Cookies and sessions

**The question:** HTTP forgets Asha after every request. So how does she stay logged in?

### Step 1. The cloakroom ticket

At a theatre you hand in your coat and get a ticket, number 57. The coat stays behind the counter. Later you show ticket 57 and get **your** coat.

Login works the same way:

- **The coat** is information about Asha, kept on the server.
- **The ticket** is a small ID, kept in her browser.

> **New words: session and cookie.** The session is the information on the server. The cookie is a small value the browser stores and sends back automatically with every request.

### Step 2. The login, step by step

1. Asha sends her email and password.
2. The server checks them.
3. It creates a session: "ticket `x9f2...` belongs to user 7".
4. It sends the ticket to her browser with the header `Set-Cookie`.
5. From now on, her browser shows the ticket on every request, by itself.

### Step 3. Where should the coats be kept?

This is the architect's question. Suppose each server keeps sessions in its own memory, and you have two servers.

Asha logs in on server 1. Her next request goes to server 2. Server 2 has never seen her ticket: "Please log in." She is annoyed.

The fix is **one cloakroom shared by all servers**. Usually this is Redis:

![Login on one API server and a later request on another, sharing a session in Redis](images/sessions-redis.png)

Follow it. Login happens on server 1, and the next request on server 2. It still works, because both look in Redis.

Now no server holds anything private. You can add, remove or restart any of them, and nobody is logged out. **This small change is what lets your API grow to many servers.**

### Step 4. Guard the ticket

The person at the counter does not know your face. Whoever holds ticket 57 gets the coat. In the same way, **whoever holds the session ID is Asha**.

So the ID must be long and random, and the cookie needs protection.

### Pause and check

- What is in the cookie, and what is in the session?
- Users are randomly logged out after you add a second server. Why?
- Someone steals the session ID. Do they need the password?

* Answers

  The cookie holds only an ID. The session holds the user's information. Sessions are in each server's own memory, so move them to Redis. No, the ID alone is enough, until the session ends.

### Go deeper

**Two attacks to know first**

- **XSS** (cross-site scripting): an attacker gets his own JavaScript to run on **your** page. It can read what your page can read.
- **CSRF** (cross-site request forgery): Asha is logged in to her bank. She opens a bad website. That site secretly makes her browser send a request to the bank, and the browser adds her cookie by itself.

**Cookie settings protect against them.** In practice, use the first three together:

| Attribute | Effect | Protects against |
| --- | --- | --- |
| `HttpOnly` | JavaScript cannot read it | Theft through XSS |
| `Secure` | Sent only over HTTPS | Eavesdropping |
| `SameSite=Lax` | Not sent on cross-site POSTs or embedded requests | Most CSRF |
| `SameSite=Strict` | Never sent from another site | More CSRF, but links from email look logged out |
| `SameSite=None` | Sent cross-site; requires `Secure` | Nothing, needed for embeds |
| `Path`, `Domain` | Limits where it is sent | Accidental sharing |
| `Max-Age` | Lifetime in seconds | Forgotten sessions |

**Places to keep sessions.** One term is new. **Sticky sessions** means the load balancer always sends Asha to the same server:

| Store | Works with many servers | Survives restart | Comment |
| --- | --- | --- | --- |
| Node.js memory | No | No | Development only |
| Memory with sticky sessions | Partly | No | Uneven load; a lost server logs users out |
| Redis | Yes | Depends on persistence | The usual choice |
| PostgreSQL | Yes | Yes | Fine at moderate scale |
| Signed cookie or JWT | Yes | Yes | No lookup, but hard to revoke |

A **JWT** is a ticket with the information written on it and signed, so the server needs no lookup. Phase 4 covers it.

**Sessions in NestJS with Redis.** The first file creates, reads and deletes sessions. The second sets the cookie:

```ts
// session.service.ts (uses the 'redis' package)
import { Inject, Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import type { RedisClientType } from 'redis';

const TTL_SECONDS = 30 * 60;

@Injectable()
export class SessionService {
  constructor(@Inject('REDIS') private readonly redis: RedisClientType) {}

  async create(userId: number): Promise<string> {
    const id = randomBytes(32).toString('base64url'); // 256 random bits
    await this.redis.set(`sess:${id}`, JSON.stringify({ userId }), { EX: TTL_SECONDS });
    return id;
  }

  async get(id: string): Promise<{ userId: number } | null> {
    const raw = await this.redis.getEx(`sess:${id}`, { type: 'EX', value: TTL_SECONDS });
    return raw ? JSON.parse(raw) : null;
  }

  async destroy(id: string) {
    await this.redis.del(`sess:${id}`);
  }
}
```

```ts
// auth.controller.ts: setting the cookie after the password is verified
res.cookie('__Host-sid', await this.sessions.create(user.id), {
  httpOnly: true,
  secure: true,
  sameSite: 'lax',
  path: '/',
});
```

Two details in this code:

- `getEx` reads the session and restarts its 30 minutes. So Asha is logged out only after 30 **quiet** minutes. This is a **sliding session**.
- A cookie name that begins with `__Host-` tells the browser to be strict: accept it only over HTTPS, and only for this exact site.

**The trade-off.** With sessions you can log someone out at once, by deleting the coat. But every request needs a look in Redis. And if Redis stops, nobody is logged in. Decide in advance what your app should do then.

**When to use which:** cookies and sessions for a website on your own domain. Tokens for mobile apps and for other companies calling your API.

### Words you now know

| Word | In one line |
| --- | --- |
| Cookie | Small value the browser sends back by itself |
| Session | Information about the user, on the server |
| Session ID | The ticket that joins the two |
| Sticky session | Always the same server for one user |
| XSS | Attacker's script runs on your page |
| CSRF | Another site uses your login |
| `HttpOnly` | JavaScript cannot read the cookie |
| `SameSite` | Limits sending it from other sites |

**Common mistakes**

- Storing tokens in `localStorage`. Any XSS can read them. An `HttpOnly` cookie cannot be read, though XSS can still act as the user while the page is open.
- Keeping the same session ID after login. An attacker who planted the ID is then logged in too. This is session fixation. Always issue a new ID.
- Storing the whole user object in the session. It goes stale. Store the ID and little else.
- Thinking `SameSite=Lax` covers everything. A GET that changes data is still exposed.

**Interview questions**

- Beginner: What is the difference between a cookie and a session?

  A cookie is stored in the browser and sent with requests. A session is stored on the server. The cookie usually carries only the session's ID.
- Intermediate: Users are randomly logged out after you add a second server. Why?

  Sessions live in each server's memory. Requests that land on the other server find nothing. Move sessions to Redis. Sticky sessions hide the problem but fail when a server restarts.
- Advanced: How would you build "log out of all devices"?

  Keep a Redis set of session IDs per user. On logout-all, delete each session and the set. Alternatively, store a `sessionVersion` on the user and in each session, and reject mismatches. That makes revocation one write, but needs the current version on each request, which you can cache.

**Exercise.** You have 2 million active sessions of about 500 bytes each, including Redis overhead. Each user sends one request every 10 seconds. Estimate memory and reads per second. Is one Redis node enough?

- Sample answer

  Memory: 2,000,000 × 500 B = 1 GB. Reads: 200,000 per second. Memory is easy. The read rate is around or above what one Redis node comfortably serves without pipelining. Options: a Redis Cluster split by session ID, or caching sessions in each API server for a few seconds, accepting that logout takes that long to apply everywhere. Add a replica for failover in any case.
