# Foundations: networks, the internet, client and server

We follow one person through this tab: Asha, who orders food from her phone. Each step adds one idea and one or two new words.

Read the numbered steps first. Stop there if you are tired. Come back for "Go deeper" on a second reading, because it assumes you know the words from the steps.

## Lesson 1. What a computer network is

**The question:** Asha taps "Order". How do those few words travel from her phone to your server?

### Step 1. Two machines need a connection

Her phone and your server are two separate machines. Something must join them: Wi-Fi, mobile signal, cables. Machines joined so they can exchange data form a **network**.

> **New word: host.** Any machine on a network. Asha's phone is a host. Your server is a host.

### Step 2. They need the same rules

A cable is not enough. If one person speaks Tamil and the other speaks French, a perfect phone line does not help. Machines also need shared rules: who speaks first, how a message looks, how it ends.

> **New word: protocol.** A set of rules for talking. You already use one daily: HTTP.

### Step 3. Big messages are cut into small pieces

The network does not send your whole JSON response at once. It cuts it into small pieces and sends each one separately. The other side joins them again.

Why? If one small piece is lost, only that piece is sent again. Small pieces also let many people share the same cable.

> **New word: packet.** One small piece of data, usually up to about 1,500 bytes. A 100 KB response becomes about 70 packets.

### Step 4. The work is split into four jobs

Sending a message involves four different problems. Instead of one giant program, there are four helpers, and each solves one problem.

Think of sending a gift by courier:

| Job | In the courier story | On the network | Example |
| --- | --- | --- | --- |
| 1. Meaning | You write the letter | What do these bytes mean? | HTTP |
| 2. Right person | "Give it to Ravi, and confirm he got it" | Which program gets it? Did it all arrive? | TCP |
| 3. Right address | House address on the box | Which machine in the world? | IP |
| 4. Next stop | The van to the next office | How do I reach the next device? | Wi-Fi, Ethernet |

> **New word: layer.** One of these jobs. Each layer uses the one below it and ignores how that one works. Your NestJS code lives in the top layer.

You will meet TCP and IP properly in later lessons. For now, remember only this: **IP finds the machine, TCP delivers to the right program and checks that everything arrived.**

### Step 5. Each layer adds its own label

You put the letter in an envelope. The office puts the envelope in a box. The driver puts the box in a van. At the other end, they are opened in reverse order.

The network does the same. Each layer takes the data from above and adds a small label with its own information.

![Encapsulation: HTTP data wrapped by TCP, IP and Ethernet headers](images/encapsulation.png)

Read it from top to bottom. The HTTP text stays the same. Only the wrapping grows.

> **New words: header and encapsulation.** A header is the label. Encapsulation is the act of wrapping data and adding labels.

### Pause and check

Can you answer these without looking up?

- What is the difference between a network and a protocol?
- Which layer finds the machine? Which one finds the program?
- Why is data cut into packets?

### See it yourself

This prints every network your computer is joined to right now:

```js
// interfaces.mjs: run with  node interfaces.mjs
import { networkInterfaces } from 'node:os';

for (const [name, addresses] of Object.entries(networkInterfaces())) {
  for (const a of addresses) console.log(name, a.family, a.cidr);
}
```

Look for an address such as `192.168.1.5`. That is your machine's address on your home network. Lesson 5 explains why it begins with 192.168.

### Why an architect cares

Layers tell you **where to look** when something fails. Check from the bottom up, as you would with a parcel: is the address correct, did the van arrive, did someone open the door, and only then, was the letter wrong?

### Go deeper

**Layer numbers.** Engineers often use numbers from an older seven-layer model called **OSI**. You need three of them:

| People say | They mean |
| --- | --- |
| Layer 7 | Application: HTTP |
| Layer 4 | Transport: TCP, UDP |
| Layer 3 | Internet: IP |

**Where you will hear this: load balancers.** A load balancer shares traffic between several servers.

- A **layer 4** load balancer sees only addresses and program numbers. It is like a guard who reads the label but never opens the box. It is fast and works for any protocol.
- A **layer 7** load balancer opens the box and reads the HTTP. So it can send `/api` to one service and `/images` to another. It does more work for each request.

**The packet size limit.** The 1,500-byte limit has a name: **MTU**, maximum transmission unit. It causes a strange bug. A VPN wraps each packet in one more label, so a full packet becomes too big. Small responses work and large ones hang. Normally a router replies "too big, send smaller", using a helper protocol called **ICMP**. If a firewall blocks ICMP, the sender never hears this.

**The trade-off.** Because layers are separate, HTTP works the same on Wi-Fi, fibre or 5G. The price is a little extra data on every packet. Also, a problem in a low layer often reaches your code only as "timeout", with no reason given.

### Words you now know

| Word | In one line |
| --- | --- |
| Network | Machines joined so they can exchange data |
| Host | Any machine on a network |
| Protocol | Rules for talking |
| Packet | One small piece of data |
| Layer | One job in the delivery |
| Header | The label a layer adds |
| MTU | The biggest packet allowed |
| Load balancer | Shares traffic between servers |

**Common mistakes**

- Treating the OSI model as a description of real code. It is a vocabulary. Real stacks follow the four-layer model loosely.
- Assuming one `write()` equals one packet. The operating system splits and merges data freely.

**Interview questions**

- Beginner: What is a protocol?

  A set of rules for format, order and meaning of messages, so independently written programs can talk. HTTP, TCP and DNS are protocols.
- Intermediate: What is the difference between a layer 4 and a layer 7 load balancer?

  Layer 4 forwards connections using IP and port without reading the content. It is fast and works for any protocol. Layer 7 parses HTTP, so it can route by path, host or header, retry requests and end TLS. It costs more CPU and adds a little latency.
- Advanced: Small API responses work through a VPN but large ones hang. What do you suspect?

  An MTU problem. The VPN adds headers, so full-size packets no longer fit. If a firewall blocks the ICMP messages that report "packet too big", the sender never learns to shrink them. Lower the MTU or clamp the TCP segment size, and allow the needed ICMP types.

**Exercise.** Your NestJS service times out calling a partner API. List one check per layer, in order, and the command you would use.

- Sample answer

  Name: `dig partner.com`. Network and transport: `nc -vz partner.com 443` tests whether the port accepts a connection. TLS: `openssl s_client -connect partner.com:443 -servername partner.com`. HTTP: `curl -v https://partner.com/health`. The first one that fails is where you start.

## Lesson 2. How the internet works

**The question:** Asha is in Mumbai. Your server is in Virginia, USA. No single cable joins them. So how does her packet get there?

### Step 1. The internet is many networks joined together

Nobody owns the whole internet. Jio has a network. Airtel has one. Amazon has one. Universities have them. They agreed to pass packets to each other, and the result is the internet.

> **New word: ISP.** Internet service provider, the company that connects you. For Asha, it is her mobile operator.

### Step 2. At each crossing, something points the way

Imagine driving to a distant village without a map. At each crossing you ask, and someone says "go left, then ask again". Nobody knows the full route, but you still arrive.

Packets travel like this. At each crossing is a machine that reads the destination address and sends the packet one step closer.

> **New words: router and hop.** A router is the machine that points the way. Each step from one router to the next is a hop. The box that gives you Wi-Fi at home is also a router, and it is your first hop.

### Step 3. Follow the packet

![Path of a packet from laptop to server through ISP, exchange and cloud edge](images/internet-path.png)

1. The laptop sends the packet to the home router.
2. The home router passes it to the ISP.
3. The ISP takes it to a place where many networks meet. This is an **internet exchange**.
4. From there it crosses other networks, perhaps through a cable under the sea. These middle networks are called **transit** networks.
5. It reaches the cloud company's network, then your server.

The dotted line is a shortcut. Sometimes the ISP and the cloud company connect directly. This is called **peering**, and it is faster because there is no middleman.

### Step 4. Distance costs time, and you cannot cheat

Data in a cable moves at about 200 km per millisecond. That is very fast, but the world is big.

- Mumbai to Virginia is about 13,000 km.
- One way: 13,000 / 200 = 65 ms.
- There and back: 130 ms, in a perfect world.
- In real life: about 200 ms, because cables bend and routers take time.

> **New word: round trip.** The time for a message to go and the reply to come back. You will also see it written as **RTT**, round-trip time.

Your code cannot make this faster. Only two things help: **make fewer trips**, or **move the server closer**.

### Pause and check

- Does any router know the full path to Virginia?
- A page needs 5 round trips, one after another, at 200 ms each. How long does the user wait for the network alone?

* Answers

  No. Each router knows only the next step. The wait is 5 × 200 = 1,000 ms, a full second, before counting any of your code.

### See it yourself

This lists the hops between you and a website:

```bash
traceroute example.com      # macOS and Linux
tracert example.com         # Windows
```

Each line is one router. Watch the milliseconds jump when the packet crosses a long distance. A line of `* * *` only means that router chose not to answer.

### Why an architect cares

Netflix puts its own servers **inside** ISP buildings and copies popular films there in advance. When you press play, the video comes from your own city, not from America. This idea, keeping copies close to users, is called a **CDN** (content delivery network). Phase 5 covers it fully.

The lesson to remember: **sometimes the best way to speed up a system is to move it, not to improve its code.**

### Go deeper

**How does a router know the next step?** It keeps a list: "for addresses like these, send there". This list is its **routing table**. If two lines match, the more exact one wins. A sign for "Andheri West" beats a sign for "Mumbai". The formal name is **longest prefix match**, and you will see it again in Lesson 4.

**How do big networks share this information?** Each large network has an ID and is called an **autonomous system**, or AS. These networks tell each other "I can reach these addresses" using a protocol called **BGP**, Border Gateway Protocol. If a sea cable breaks, BGP helps find another way, in seconds to minutes.

**What can go wrong?** BGP was built on trust. If one network wrongly says "I can reach that bank", traffic may flow to it. This is a **BGP hijack** if done on purpose, or a **leak** if by mistake. A newer system of signed claims, called **RPKI**, lets networks reject many false ones.

**The trade-off.** With no central boss, the internet can grow without limit and survive broken parts. But you cannot choose the path, and nobody promises delivery or speed.

**When you will use this:** choosing a cloud region, deciding on a CDN, or explaining why only users of one ISP have a problem.

### Words you now know

| Word | In one line |
| --- | --- |
| ISP | The company that connects you |
| Router | Sends a packet one step closer |
| Hop | One step between routers |
| Round trip (RTT) | Time to go and come back |
| Peering | Two networks connected directly |
| CDN | Copies kept close to users |
| Routing table | A router's list of directions |
| BGP | How big networks share directions |

**Common mistakes**

- "The cloud removes distance." A region is a set of buildings in a real place.
- "If it works for me, the network is fine." Users on another ISP take another path.
- Reading `* * *` in traceroute as a failure. Many routers simply do not reply.

**Interview questions**

- Beginner: What does a router do?

  It connects networks. It reads each packet's destination IP and forwards it to the next hop using its routing table.
- Intermediate: Why does a CDN help even when your server is fast?

  Because round-trip time is set by distance. Loading a new page needs several round trips for TCP, TLS and HTTP. Cutting each from 200 ms to 10 ms saves far more than speeding up server code.
- Advanced: What is a BGP hijack or leak, and what can you do about it?

  A network wrongly announces that it can reach someone else's addresses, so traffic is drawn to it. Signed route origins (RPKI) let networks reject many false announcements. As an application owner you rely on TLS to stop impersonation, and on monitoring from many networks to notice.

**Exercise.** You have 70% of users in India and 30% in Germany, and one server in Virginia. Pages need six sequential round trips. Estimate the network delay for an Indian user now, and after moving the server to Mumbai with a 20 ms round trip.

- Sample answer

  Now: 6 × 200 ms = 1,200 ms. After: 6 × 20 ms = 120 ms. German users also change, since Germany to Mumbai is roughly 110 to 130 ms against about 90 to 100 ms to Virginia. Cutting the number of round trips helps both groups, so do that too.

## Lesson 3. Client-server architecture

**The question:** Asha's packet has reached your server. Who speaks first, who answers, and who decides what is true?

### Step 1. One side asks, the other side answers

In a restaurant, the customer orders and the kitchen cooks. The kitchen does not start cooking before someone orders.

> **New words: client and server.** The client starts the conversation. The server waits and answers.

Asha's app is the client. Your NestJS app is the server.

### Step 2. These are roles, not machines

To answer Asha, your NestJS app must ask PostgreSQL for data. In that moment NestJS is the one asking, so NestJS is now the **client**, and PostgreSQL is the server.

![Browser and mobile app call a NestJS API, which is itself a client of PostgreSQL and Redis](images/client-server.png)

Follow the arrows. Each arrow starts at a client and ends at a server. NestJS has arrows on both sides, so it plays both roles.

### Step 3. Why not let each phone keep its own data?

Suppose Asha's phone stored her wallet balance, with no server. She could change 100 to 100,000. And if she used two phones, which balance would be right?

One place must hold the correct data and check the rules.

> **New term: source of truth.** The one place whose data counts as correct. Usually this is your database, protected by your server.

So **never trust the client**. Anyone can send any request to your API with a tool such as `curl`. Check the price, the role and the owner on the server, even if the app already checked them.

### Step 4. What your code does in `listen()`

You have written `app.listen(3000)` many times. This is what happens:

1. Your app tells the operating system: "I will answer calls on number 3000."
2. Asha's app connects.
3. The operating system gives your app a handle for that one conversation.
4. Your app reads the request from it, works, and writes the answer to it.
5. The connection is closed, or kept open for the next request.

> **New word: socket.** The handle for one conversation. Think of one telephone receiver per caller. 500 connected users means 500 sockets.

### Step 5. The most important idea in this lesson

When you call a normal function, two things can happen: it returns, or it throws an error.

When you call another machine, there is a **third** possibility: no answer at all.

Asha pays 500 rupees. Your server asks the bank. Five seconds pass with no reply. Did the payment happen?

- Maybe the request never reached the bank. Not paid.
- Maybe the bank took the money, and the reply was lost. **Paid.**

From your side, both look exactly the same.

> **New word: timeout.** You stopped waiting. It does not mean "it failed". It means "I do not know".

If you simply try again, Asha may pay twice. The common solution is to send a unique ID with the payment, and send **the same ID** when you retry. The bank sees the ID and knows it is the same payment. This ID is called an **idempotency key**, and Lesson 11 shows how to build it. Many ideas in Phase 5 exist because of this one problem.

### Pause and check

- Your NestJS app reads from Redis. Who is the client?
- The app hides the Delete button from normal users. Is the API safe now?
- A request timed out. Can you say that it failed?

* Answers

  NestJS is the client. No, because anyone can call the API directly, so the server must check. No, you only know that you got no answer in time.

### Why an architect cares

One central server gives you control and one truth. It also gives you two problems: it can become too busy, and if it stops, everything stops. The second is called a **single point of failure**. Much of system design is about keeping the benefits while removing these two problems.

### Go deeper

**How can Node.js serve thousands of users with one thread?** Think of one waiter with fifty tables. The waiter does not stand beside a table while the guests eat. They move to whichever table raises a hand.

Node.js works this way. Most sockets are quiet most of the time. The operating system tells Node.js which ones have new data, and Node.js runs a short piece of your code for each. This is the **event loop**. On Linux, the system feature that reports ready sockets is called **epoll**.

It works only if each job is short. If the waiter stops to cook for ten seconds, all fifty tables wait. That is why heavy calculations block a Node.js server. Phase 3 explains this fully.

**What if many clients connect at the same moment?** The operating system keeps them in a waiting line until your app picks them up. This is the **accept queue**. If it fills up, new clients see slow or failed connections.

**The other model: no central server.** In **peer-to-peer** (P2P), every machine is both client and server.

|  | Client-server | Peer-to-peer |
| --- | --- | --- |
| Who holds the truth | The server | Spread across everyone |
| Security | Easier to control | Hard |
| Who pays for growth | You add servers | Each user brings capacity |
| If one machine fails | May affect everyone | Others continue |
| Example | Amazon checkout | BitTorrent |

WhatsApp uses both. A **message** goes through a server, so it can wait there while your friend's phone is off. A **one-to-one call** tries to join the two phones directly, because a stop in the middle adds delay.

**When to use which:** choose client-server for nearly all business systems. Think about P2P only when users exchange large or very time-sensitive data, and no central record is needed.

### Words you now know

| Word | In one line |
| --- | --- |
| Client | Starts the conversation |
| Server | Waits and answers |
| Source of truth | The place whose data counts as correct |
| Socket | The handle for one conversation |
| Timeout | "I do not know what happened" |
| Idempotency key | Same ID on a retry, so work is done once |
| Single point of failure | One part that stops everything |
| Event loop | How one Node.js thread serves many users |
| Peer-to-peer | Every machine is client and server |

**Common mistakes**

- Trusting the client. Anyone can send any request with `curl`. Validate price, role and ownership on the server.
- Treating a network call like a function call. A function returns or throws. A network call can also **time out with an unknown result**: the server may have done the work. Remember this one. It leads to idempotency, retries and sagas later.

**Interview questions**

- Beginner: Can one machine be both client and server?

  Yes. The words describe who starts the conversation. An API server is a client of its database.
- Intermediate: How does a Node.js server handle 10,000 connections with one JavaScript thread?

  Sockets are non-blocking. The kernel reports which ones are ready (epoll on Linux), and the event loop runs a short callback for each. It works while callbacks stay short. CPU-heavy work blocks every client.
- Advanced: A payment call timed out. Did the payment happen?

  You cannot know from the timeout. The request, the work or the response may have been lost. Send a unique idempotency key with the request and retry with the same key, or query the payment's status. Never blindly create a second payment.

**Exercise.** Draw a food delivery system with a customer app, rider app, API, database and payment provider. Mark who is client and who is server on every line. Which line is hardest, and why?

- Sample answer

  Both apps are clients of the API. The API is a client of the database and the payment provider. The provider also calls your webhook, so there it is the client. The hardest line is API to rider app: the server wants to start the conversation, and a plain client-server model does not allow that. Lesson 17 solves it.
