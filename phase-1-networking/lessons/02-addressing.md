# Addressing: IPs, private networks, ports

An IP address finds the machine. A port finds the program on it. Whether that IP is public or private decides who can even try to connect.

## Lesson 4. IP addresses: IPv4 and IPv6

**The question:** In Lesson 2, routers sent Asha's packet towards your server's address. What does that address look like?

### Step 1. Every machine on a network needs an address

A courier cannot deliver to "Ravi". He needs an address. Packets are the same.

> **New word: IP address.** A number that tells routers where a machine is. Example: `203.0.113.10`.

It is four numbers with dots between them. Each number goes from 0 to 255.

### Step 2. There are two versions

The older version allows about 4.3 billion addresses. That sounded endless in 1981. Today there are more devices than that, so a newer, much longer version was made.

> **New words: IPv4 and IPv6.** IPv4 is the short, old one: `203.0.113.10`. IPv6 is the long, new one: `2001:db8::10`. Both are in use today.

We use IPv4 in the next steps because it is easier to read.

### Step 3. An address has two parts

Think of a phone number: `022` is the code for Mumbai, and the rest is one phone in Mumbai. An exchange far away needs only the `022` part.

An IP address works the same way. The first part names the **network**. The last part names the **machine** in it.

### Step 4. The slash shows where the first part ends

You will see addresses such as `10.0.1.0/24`. The `/24` says how much of the address belongs to the network.

An IPv4 address is 32 bits, 8 bits for each number. `/24` means the first 24 bits, so the first **three** numbers, are the network. One number is left for machines: 0 to 255, which is 256 addresses.

> **New word: CIDR.** This slash notation. People say "cider".

**The trick to remember: a smaller number after the slash means a bigger network.**

| CIDR | Addresses (2 to the power of 32 minus prefix) | Typical use |
| --- | --- | --- |
| `/32` | 1 | One host in a firewall rule |
| `/24` | 256 | One subnet |
| `/20` | 4,096 | A large subnet, such as Kubernetes nodes |
| `/16` | 65,536 | A whole VPC |
| `/0` | All | "Anywhere" |

You do not need to memorise all of these. Remember `/24` = 256 and `/16` = 65,536.

### Step 5. Use it: plan a cloud network

In AWS you get your own private area. You choose one big range, then cut it into smaller ranges for different jobs.

> **New words: VPC and subnet.** A VPC (virtual private cloud) is your own private network in the cloud. A subnet is one smaller piece of it.

![A 10.0.0.0/16 VPC split into public, application and data subnets](images/vpc-subnets.png)

The whole VPC is a `/16`. Each box is one subnet. "Zone A" and "zone B" are separate data centres, so if one has a power cut, the other continues.

### Pause and check

- Which is bigger, a `/16` or a `/24`?
- In `10.0.1.0/24`, which part names the network?
- Are `10.0.1.5` and `10.0.1.200` in the same `/24`? What about `10.0.2.5`?

* Answers

  The `/16` is bigger. The network part is `10.0.1`. The first two are in the same network. `10.0.2.5` is not, because its third number is different.

### Go deeper

**How a machine uses the two parts.** Before sending, it compares the network part of the destination with its own. Same network: deliver directly. Different: hand it to the router. In this role the router is called the **default gateway**. When a router has two matching directions, the more exact one wins, so a `/24` beats a `/16`. This is the longest prefix match from Lesson 2.

**IPv4 and IPv6 side by side.** Two words appear in this table. **NAT** lets many devices share one public address, and Lesson 5 explains it. **DHCP** is the service that gives your laptop an address when it joins the Wi-Fi.

|  | IPv4 | IPv6 |
| --- | --- | --- |
| Size | 32 bits | 128 bits |
| Local address assignment | Usually DHCP | Self-configured or DHCPv6 |
| Shared public addresses (NAT) | Nearly always | Not needed |
| Broadcast | Yes | No, uses multicast |
| DNS record | `A` | `AAAA` |

A machine with only IPv4 cannot talk directly to one with only IPv6. So most systems run both, which is called **dual stack**.

**What this changes in your code.** IPv6 is common on mobile networks, and India is well above the world average. Google saw [about half of its users on IPv6](https://blog.apnic.net/2026/04/28/google-hits-50-ipv6) on one day in March 2026. Two things often break:

1. **A column that is too short.** `VARCHAR(15)` fits IPv4 only. In PostgreSQL, use the `inet` type.
2. **Limiting logins per address.** With IPv6, one user usually owns a huge block of addresses, a whole `/64`. If you limit each address, an attacker simply uses the next one. Limit the whole `/64`.

This query counts login attempts by network, not by single address:

```sql
CREATE TABLE login_attempts (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ip         inet NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Attempts per network: /24 for IPv4, /64 for IPv6
SELECT network(set_masklen(ip, CASE family(ip) WHEN 4 THEN 24 ELSE 64 END)) AS net,
       count(*)
FROM login_attempts
WHERE created_at > now() - interval '10 minutes'
GROUP BY net
ORDER BY count(*) DESC;
```

**The trade-off.** IPv4 works everywhere, but public addresses are scarce and clouds charge for them. IPv6 has plenty, but some tools and partners do not support it yet. Running both reaches everyone, but you maintain two sets of security rules.

**A good default:** private IPv4 inside your VPC, and both versions on the public entrance.

### Words you now know

| Word | In one line |
| --- | --- |
| IP address | Where a machine is |
| IPv4 / IPv6 | Old short version / new long version |
| CIDR | The slash that shows the size of a network |
| VPC | Your private network in the cloud |
| Subnet | One piece of that network |
| Default gateway | The router that takes packets outside |
| Dual stack | Running IPv4 and IPv6 together |

**Common mistakes**

- Giving two VPCs the same range. They can never be peered without painful renumbering. Plan ranges for the whole company first.
- Choosing subnets that are too small. Kubernetes may give each pod an IP, and AWS reserves five addresses per subnet.
- Treating an IP as a person. Thousands of mobile users can share one IPv4 address.

**Interview questions**

- Beginner: How many addresses are in 10.0.0.0/24?

  256, because 8 bits remain for hosts. On a normal network 254 are usable, since the first names the network and the last is broadcast. AWS leaves 251.
- Intermediate: Why does IPv6 remove the need for NAT?

  NAT lets many devices share one scarce public IPv4 address. IPv6 has enough addresses for every device to have its own. You still need a firewall. NAT blocked unsolicited inbound traffic by accident, not by design.
- Advanced: You must connect two acquired companies whose VPCs both use 10.0.0.0/16. What are your options?

  Peering will not work with overlapping ranges. Options: expose only the needed services through private endpoints such as AWS PrivateLink; translate addresses with a NAT layer between them; or renumber one side. Private endpoints are usually best because they also limit exposure to specific services.

**Exercise.** Split `10.20.0.0/16` for production: two zones, each with a public, an application and a database subnet. The application tier may reach 3,000 pods per zone.

- Sample answer

  Application: 3,000 needs at least a `/20` (4,096), or a `/19` for growth: `10.20.32.0/19` and `10.20.64.0/19`. Public: `10.20.0.0/24` and `10.20.1.0/24`. Database: `10.20.8.0/24` and `10.20.9.0/24`. Nothing overlaps, and `10.20.96.0` upward stays free for a third zone.

## Lesson 5. Public and private IP addresses

**The question:** Asha can reach your server. Should she also be able to reach your database?

### Step 1. Some addresses work everywhere, some only inside

An office has one main phone number that anyone can call. Inside, each desk has a short extension, such as 204. From outside, dialling 204 does nothing.

> **New words: public IP and private IP.** A public IP is the main number: the whole internet can reach it. A private IP is the extension: it works only inside its own network.

### Step 2. You can recognise a private address

Three ranges are reserved for private use:

| Private range | Size | Commonly seen in |
| --- | --- | --- |
| `10.0.0.0/8` | 16.7 million | Cloud VPCs |
| `172.16.0.0/12` | 1 million | Docker networks |
| `192.168.0.0/16` | 65,536 | Home routers |

Your laptop at home probably has `192.168.1.something`. So does your neighbour's. There is no conflict, because each address works only inside its own home. Two offices can both have an extension 204.

One more to know: `127.0.0.1`, also called `localhost`, always means "this same machine".

### Step 3. How does a private machine use the internet?

Your laptop has a private address, yet websites can reply to it. How?

When you call out from extension 204, the other person sees the **main** office number. If they reply, the switchboard remembers that it was you who called, and connects them to 204.

Your router does this for packets:

1. Your laptop sends a packet from `192.168.1.5`.
2. The router replaces that with its own public address, and writes a note: "this conversation belongs to 192.168.1.5".
3. The reply comes to the router.
4. The router reads its note and passes the reply to your laptop.

> **New word: NAT.** Network address translation: swapping a private address for a public one on the way out, and back again on the way in.

What if a stranger sends a packet first? The router has no note for it, so it drops it. **Calls out work. Surprise calls in do not.**

### Step 4. Use it: hide your database

This is the shape of most cloud systems:

![VPC with a public load balancer and NAT gateway, and private NestJS and PostgreSQL](images/vpc-public-private.png)

Follow two paths:

- **In:** users reach only the load balancer. It passes requests to NestJS. Users have no way to reach PostgreSQL.
- **Out:** NestJS calls the payment company through the **NAT gateway**, which is NAT as a cloud service.

**The rule: only the entrance and the exit are public. Databases, Redis and queues are always private.**

### Pause and check

- Two homes both have a device at `192.168.1.5`. Is that a problem?
- Why can your laptop open a website, when a stranger cannot open a connection to your laptop?
- Which of these needs a public address: load balancer, NestJS, PostgreSQL?

* Answers

  No problem, as each works only inside its own home. The router has a note for conversations you started, and none for the stranger's. Only the load balancer.

### Go deeper

**What makes a subnet public in AWS?** Not its name. A subnet is public if its **route table**, its list of directions, has a path to the internet through an **internet gateway**.

**Add a second lock.** A **security group** is a list of who may connect to a machine. Let PostgreSQL accept connections only from your NestJS machines.

**An attack you must know: SSRF.** Suppose your app shows link previews, so your server opens any link a user gives. An attacker cannot reach your private network, but **your server can**. He gives the link `http://169.254.169.254/`. In the cloud this special address, the **metadata service**, can hand out passwords for your cloud account. Your server opens it for him.

This is called **server-side request forgery**: the attacker makes your server send requests. One protection is to refuse internal addresses:

```js
// ssrf-guard.mjs
import { BlockList, isIPv4 } from 'node:net';

const internal = new BlockList();
internal.addSubnet('0.0.0.0', 8);
internal.addSubnet('10.0.0.0', 8);
internal.addSubnet('100.64.0.0', 10);
internal.addSubnet('127.0.0.0', 8);
internal.addSubnet('169.254.0.0', 16); // cloud metadata
internal.addSubnet('172.16.0.0', 12);
internal.addSubnet('192.168.0.0', 16);
internal.addAddress('::', 'ipv6');
internal.addAddress('::1', 'ipv6');
internal.addSubnet('fc00::', 7, 'ipv6');
internal.addSubnet('fe80::', 10, 'ipv6');

export const isInternal = (ip) =>
  internal.check(ip, isIPv4(ip) ? 'ipv4' : 'ipv6');
```

The list also holds two you have not met. `169.254.x.x` is called **link-local** and includes the metadata address. `100.64.0.0/10` is used by mobile operators when many customers share one public address.

Check the **address you really connect to**, not only the name in the link. A name can point to a safe address when you check, and to an internal one a second later. Check again after every redirect. Lesson 19 adds a stronger protection.

**The trade-off.** Private addresses remove most attackers at once. In return you pay for a NAT gateway, and your own team needs a safe way in, such as a VPN.

### Words you now know

| Word | In one line |
| --- | --- |
| Public IP | The whole internet can reach it |
| Private IP | Works only inside its network |
| NAT | Swaps private for public on the way out |
| NAT gateway | NAT as a cloud service |
| Route table | A subnet's list of directions |
| Security group | Who may connect to a machine |
| SSRF | Tricking your server into opening internal links |

**Common mistakes**

- "Private means secure." One compromised container can attack its neighbours. Still use authentication and TLS.
- Giving a database a public IP "just for debugging". Scanners find open ports within minutes to hours.
- Running one NAT gateway for all zones. If its zone fails, every zone loses outbound access.

**Interview questions**

- Beginner: Can two houses both have a device at 192.168.1.5?

  Yes. Private addresses need to be unique only inside their own network.
- Intermediate: How does a server in a private subnet download packages?

  Its route table sends internet traffic to a NAT gateway in a public subnet. NAT replaces the private source address with its public one and maps replies back.
- Advanced: Calls to a partner API fail under load with connection timeouts, but CPU is low. How can NAT be the cause?

  Every connection to the same destination IP and port needs a distinct source port on the NAT gateway. AWS documents a limit of 55,000 simultaneous connections per destination for each gateway IP. Without connection reuse you exhaust it. Enable keep-alive first, then add IPs or gateways.

**Exercise.** A teammate proposes a public IP on PostgreSQL, with a firewall rule allowing only office IPs, so analysts can connect. Give two risks and a better design.

- Sample answer

  One wrong rule exposes the database to the world. Office IPs also change and are shared by everyone in the building, so they do not identify a person. Better: keep it private, add a read replica for analysts, and reach it through a VPN or identity-aware access tool that logs each user.

## Lesson 6. Network ports

**The question:** The packet reached the right machine. But that machine runs Nginx, NestJS and Redis. Which one should get it?

### Step 1. The address is the building, the port is the flat

A courier with only the building's address stands at the gate, confused. He also needs the flat number.

> **New word: port.** A number from 0 to 65535 that says which program should get the data.

In `203.0.113.10:443`, the machine is `203.0.113.10` and the program is at port `443`. You use this daily: `localhost:3000` is "this machine, port 3000".

### Step 2. The client has a port too

The server's reply must find the right program on Asha's phone. So her phone also uses a port. It picks any free one, such as 51000, and gives it up later.

> **New word: ephemeral port.** A temporary port for the client. "Ephemeral" means "lasting a short time".

### Step 3. Four values make one connection

How does the server keep two users apart, if both come to port 443? It looks at all four values together: client address, client port, server address, server port.

![Three clients connect to one server port as three separate connections](images/ports-4-tuple.png)

All three arrows end at the same place. But each starts from a different address or port, so they are three separate connections.

> **New word: 4-tuple.** Those four values together. They identify one connection.

This kills a common myth. A server is **not** limited to 65,535 users on one port. Its real limits are memory and the number of sockets the system allows. You may see that second limit called **file descriptors**.

### Step 4. Ports you should recognise

Some programs have a usual port, so everyone knows where to find them:

| Port | Service | Expose to the internet? |
| --- | --- | --- |
| 22 | SSH | Avoid |
| 53 | DNS | Only for DNS servers |
| 80 | HTTP | Yes, to redirect to HTTPS |
| 443 | HTTPS (TCP), HTTP/3 (UDP) | Yes |
| 3000 | Node.js apps by habit | No |
| 5432 | PostgreSQL | No |
| 6379 | Redis | No |
| 27017 | MongoDB | No |

**The rule: open 443 to the world, and 80 only to redirect to 443. Keep everything else private.**

### Pause and check

- What does `localhost:5432` mean?
- Two users connect to port 443 at the same time. How does the server tell them apart?
- You start your app and see `EADDRINUSE`. What happened?

* Answers

  PostgreSQL on this machine. Their addresses or client ports are different. Another program is already using that port.

### Go deeper

**A real failure: running out of ports.** Every new connection **from** your server needs a temporary port. Linux usually has about 28,000 of them. After a connection closes, its port rests for 60 seconds before it can be used again. This resting state is called **TIME\_WAIT**.

Now suppose your API opens a new connection to Redis for every request:

- 28,000 ports / 60 seconds = about 470 new connections per second.
- Go above that and no port is free. Node.js shows `EADDRNOTAVAIL`.

The solution is simple: **open a few connections and reuse them.** You will see this idea many times.

**Which door do you listen on?** This catches many people with Docker. A container is like a separate small machine, so inside it `127.0.0.1` means "only this container". To accept visitors from outside, listen on `0.0.0.0`, which means "all doors":

```ts
// main.ts
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // 127.0.0.1 accepts only this machine. Inside Docker that means only this container.
  // 0.0.0.0 accepts every IPv4 interface, which containers need.
  await app.listen(Number(process.env.PORT ?? 3000), '0.0.0.0');
}
bootstrap();
```

```bash
ss -ltnp          # Linux: which process listens on which port
lsof -i :3000     # macOS and Linux: who holds port 3000
ss -s             # totals, including TIME_WAIT
```

The commands above answer "who is using this port?" You will need them often.

**The trade-off.** Ports let many programs share one address, and make firewall rules simple. But a port is only a number. Nothing forces port 443 to carry HTTPS, so an open or closed port alone is weak security.

### Words you now know

| Word | In one line |
| --- | --- |
| Port | Which program on the machine |
| Ephemeral port | The client's temporary port |
| 4-tuple | Four values that identify one connection |
| TIME\_WAIT | A closed port resting for 60 seconds |
| `0.0.0.0` | Listen on all doors |
| `127.0.0.1` | Only this machine |

**Common mistakes**

- Publishing Redis in Docker Compose with `6379:6379` on a public server. This opens it on all interfaces, and Docker's rules can bypass the host firewall. Use `127.0.0.1:6379:6379`, or no mapping.
- Reading `ports: '8080:3000'` backwards. It is host first, then container.
- Moving SSH to another port and calling it secured. It only reduces log noise.

**Interview questions**

- Beginner: What does EADDRINUSE mean?

  Another process already listens on that IP and port. Find it with `lsof -i :3000`, then stop it or choose another port.
- Intermediate: Can one server port handle more than 65,535 connections?

  Yes. Connections are identified by the 4-tuple, and clients differ in IP and port. The 65,535 ceiling applies to one client IP talking to one server IP and port.
- Advanced: Your service logs EADDRNOTAVAIL when calling an internal API. What do you do?

  Confirm ephemeral port exhaustion by counting TIME\_WAIT sockets with `ss`. Fix the cause: reuse connections with a keep-alive agent or pool. Then consider a wider port range, or more destination IPs. Tuning the kernel without fixing reuse only delays the failure.

**Exercise.** A container runs Nest with `app.listen(3000, '127.0.0.1')` and Compose maps `8080:3000`. The browser cannot reach `localhost:8080`. Why, and what is the fix?

- Sample answer

  Inside a container, `127.0.0.1` means the container itself. Docker forwards traffic to the container's network interface, where nothing listens. Bind to `0.0.0.0`. To keep it private to your laptop, restrict the host side: `127.0.0.1:8080:3000`.
