# HTTPS and TLS

HTTPS is HTTP inside an encrypted tunnel. As an architect you mainly decide two things: where that tunnel ends, and who renews the certificate.

## Lesson 14. HTTP and HTTPS

**The question:** Asha is on café Wi-Fi. Her password passes through machines owned by strangers. Why can't they read it?

### Step 1. HTTP is a postcard

Anyone who carries a postcard can read it. They can even change a word with a pen. Plain HTTP is like that: the café, the ISP and everyone between can read it.

### Step 2. HTTPS is a locked box

Put the same message in a locked box that only the receiver can open. The carriers still deliver it, but they cannot read or change it.

> **New words: encryption, TLS and HTTPS.** Encryption turns a message into nonsense that only the holder of a key can read. TLS is the protocol that does this for network traffic. HTTPS is simply HTTP inside TLS.

You may hear "SSL". It is the old name, and the old version is no longer safe. People mean TLS.

### Step 3. It gives three promises

A lock alone is not enough. What if you gave the locked box to a thief dressed as the bank? So TLS also checks **who** you are talking to:

| Guarantee | Question it answers | Mechanism |
| --- | --- | --- |
| Confidentiality | Can others read it? | Symmetric encryption such as AES-GCM |
| Integrity | Was it changed? | An authentication tag on each record |
| Authentication | Is this really shop.com? | Certificate and digital signature |

Focus on the first two columns. The third only names the tools, and Lesson 15 explains the important ones.

### Step 4. What can a stranger still see?

The box is locked, but the address is written on the outside:

| What an observer on the network sees | HTTP | HTTPS |
| --- | --- | --- |
| IP addresses, timing, data size | Yes | Yes |
| Hostname | Yes | Usually, through DNS and the SNI field |
| Path, query, headers, cookies, body | Yes | No |

So the café can learn **that** Asha visited shop.com, but not **what** she did there. (SNI is the small field that carries the site's name. Lesson 15 covers it.)

### Step 5. Where do you open the box?

This is the architect's decision. Asha's box arrives at your load balancer. Open it there, or pass it on locked?

> **New term: TLS termination.** The place where the box is opened.

![Three TLS designs: passthrough, re-encryption and edge termination](images/tls-termination.png)

Look at the second arrow in each row:

- **Edge termination** (bottom): opened at the load balancer, then plain HTTP inside your network. Simple.
- **Re-encryption** (middle): opened, read, then locked again for the last part. Safer.
- **Passthrough** (top): never opened on the way. Only your app can read it.

### Pause and check

- What are the three promises of TLS?
- A site shows the padlock. Does that mean the site is honest?
- With edge termination, is the traffic inside your network encrypted?

* Answers

  Nobody can read it, nobody can change it, and you know which site it is. No. It means the line is private and the name matches. A thief can own a site with a padlock too. No, it is plain HTTP after the load balancer.

### Go deeper

**Which design to choose.** A **WAF** (web application firewall) is a filter that blocks known attacks. It must read the traffic, so it cannot work on a locked box:

| Design | Advantage | Disadvantage | Choose when |
| --- | --- | --- | --- |
| Edge termination | Simple, proxy can cache and route | Plain text inside your network | Small systems with a trusted VPC |
| Re-encryption | Protected on every hop, proxy still useful | More certificates and CPU | Payments, health, many teams |
| Passthrough | Only the app can decrypt | No path routing, caching or WAF | The app must verify client certificates |

**Three settings for every site**

1. Redirect port 80 to 443, so HTTP visitors move to HTTPS.
2. Mark cookies as `Secure`, so they travel only in the locked box.
3. Send a header called **HSTS**. It tells the browser: "for the next year, use only HTTPS for this site".

Why is HSTS needed, if you already redirect? Because the very first HTTP request is still a postcard. Someone on the café Wi-Fi could catch it and never pass on your redirect. With HSTS, the browser does not send the postcard at all.

In NestJS, behind one load balancer:

```ts
// main.ts for an app behind one TLS-terminating proxy
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // Trust exactly one proxy, so req.protocol and req.ip are correct
  app.set('trust proxy', 1);
  // Sets Strict-Transport-Security and other security headers
  app.use(helmet({ strictTransportSecurity: { maxAge: 31_536_000 } }));
  await app.listen(3000, '0.0.0.0');
}
bootstrap();
```

**Why `trust proxy`?** The load balancer opened the box, so your app receives plain HTTP. Your app then thinks that Asha used HTTP. The load balancer leaves a note in a header, `X-Forwarded-Proto: https`. This setting means "believe that note". Without it, your app may redirect to HTTPS again and again, forever.

**The trade-off.** HTTPS costs one extra round trip on a new connection, and someone must look after certificates. The encryption work itself is tiny on modern machines. So for public traffic there is no real choice: always use it.

### Words you now know

| Word | In one line |
| --- | --- |
| Encryption | Making a message unreadable without the key |
| TLS | The protocol that does it |
| HTTPS | HTTP inside TLS |
| TLS termination | Where the box is opened |
| HSTS | "Browser, always use HTTPS here" |
| WAF | A filter that blocks known attacks |

**Common mistakes**

- "The padlock means the site is honest." It means the connection is private and the domain matches. Phishing sites have certificates too.
- Putting secrets in URLs. TLS protects them in transit, but they land in server logs, browser history and analytics.
- Enabling HSTS with `includeSubDomains` and a long life before every subdomain supports HTTPS. Browsers will remember, and you cannot call it back. Start with a short `maxAge`.

**Interview questions**

- Beginner: What does HTTPS add to HTTP?

  Encryption so others cannot read it, integrity so they cannot change it, and authentication so you know which domain you reached.
- Intermediate: What attack does HSTS stop that a redirect does not?

  The first request to `http://` is plain text, so an attacker can intercept it and never pass on the redirect. This is SSL stripping. With HSTS the browser upgrades to HTTPS itself. The very first visit stays exposed unless the domain is on the browsers' preload list.
- Advanced: Should traffic between a load balancer and pods in the same VPC be encrypted?

  It depends on the threat model. Edge termination is simpler and often acceptable. Encrypt when regulation requires it, when several tenants or teams share the network, or when you assume a breach will happen. A service mesh can automate mutual TLS, at the cost of another system to run. State the threat first, then the cost.

**Exercise.** After moving behind a load balancer, your app enters an endless redirect loop. It has code that redirects to HTTPS when `req.protocol` is `http`. Explain the loop and the fix.

- Sample answer

  The load balancer ends TLS and forwards plain HTTP, so the app always sees `http` and redirects. The browser asks again over HTTPS, and the app again sees `http`. Trust the proxy so Express reads `X-Forwarded-Proto`, or do the redirect only at the load balancer.

## Lesson 15. The TLS handshake

**The question:** To lock and open the box, both sides need the same key. How can they agree on a key while strangers listen?

This is the hardest lesson in the phase. Take it slowly. You do not need the mathematics.

### Step 1. Two kinds of lock

> **New term: symmetric encryption.** One key both locks and opens, like your house key. Very fast. Problem: how do you give the other person a copy safely?

> **New term: asymmetric encryption.** Two matching keys. The **public key** can be given to everyone. The **private key** is never shared. It is slower, but strangers can use it without meeting first.

TLS uses both. It uses the slow, clever kind for a moment at the start, to agree on a key. Then it uses the fast kind for all the data.

### Step 2. Agreeing on a secret in public

Imagine mixing paint in front of a crowd:

1. Everyone sees the same yellow paint.
2. Asha secretly adds her red. The server secretly adds its blue.
3. They swap pots. The crowd sees both mixed pots.
4. Asha adds her red to the server's pot. The server adds its blue to hers.

Both now hold yellow + red + blue: **the same colour**. The crowd saw everything, but cannot un-mix paint, so it cannot make that colour.

That final colour is the shared key. The method is called **Diffie-Hellman**. The mixed pot that each side sends is its **key share**.

### Step 3. But who is on the other side?

Asha now has a secret shared with **someone**. Is it shop.com, or a thief in the café?

The server shows an ID card.

> **New words: certificate and CA.** A certificate is an ID card that says "this public key belongs to shop.com". A CA (certificate authority) is the trusted office that issues it, like a passport office.

A photocopy of your passport does not make someone you. So the server must also **prove** it owns the certificate. It signs the conversation with its private key, which nobody else has.

### Step 4. Why does Asha's phone trust the CA?

Her phone came with a list of trusted offices already inside. Usually there is one more office in between:

![Certificate chain from root CA to intermediate to shop.com](images/certificate-chain.png)

Read it from left to right. The phone trusts the **root**. The root vouches for the **intermediate**. The intermediate vouches for shop.com. This is called the **certificate chain**.

### Step 5. The whole conversation

![TLS 1.3 handshake between client and server](images/tls-handshake.png)

1. **ClientHello:** Asha's phone says hello. It sends its mixed paint and the name of the site it wants.
2. **ServerHello:** the server sends its mixed paint. Both now have the same key.
3. The server sends its certificate and its signature, already locked.
4. The phone checks four things: Is the chain trusted? Is the name shop.com? Are the dates valid? Is the signature right?
5. Everything after that uses the fast key.

The cost is **one round trip**, on top of the TCP hello.

### Pause and check

- Why does TLS use two kinds of encryption?
- A thief copies the certificate of shop.com. Can he pretend to be shop.com?
- Who issues certificates?

* Answers

  The asymmetric kind lets strangers agree on a key. The symmetric kind is fast enough for all the data. No, because he lacks the private key and cannot produce the signature. A certificate authority.

### Go deeper

**Three names from the first message.** **SNI** is the name of the site, which lets one server hold certificates for many sites. **ALPN** is the list of HTTP versions the client can speak. A **cipher** is the exact method of locking, and the two sides choose one they both know.

**Old recordings stay secret.** The secret paints are thrown away after each conversation. So if someone steals the server's private key next year, they still cannot open what they recorded today. This is **forward secrecy**.

**Two versions you will meet:**

|  | TLS 1.2 | TLS 1.3 |
| --- | --- | --- |
| Round trips for a new connection | 2 | 1 |
| Round trips when resuming | 1 | 1, or 0 with early data |
| Forward secrecy | Optional | Always with certificates |
| Weak ciphers | Possible if misconfigured | Removed |

**Resuming** means coming back to a server you spoke to recently. With **early data**, also called 0-RTT, the client may send its request at once, with no waiting. The danger is that an attacker can copy that message and send it again. So allow it only for requests that change nothing, like GET.

**The practical problem: certificates expire.** If nobody renews one, every visitor sees a scary warning, and your site is effectively down. The allowed lifetime is also shrinking. Since March 2026 it is at most 200 days. It falls to 100 days in March 2027, and to [47 days in March 2029](https://www.digicert.com/faq/tls-ssl-certificate-validity).

So let a tool renew them. **ACME** is the protocol for automatic renewal, and Let's Encrypt is a well-known free CA that uses it. Still check, because automatic tools fail too:

```js
// cert-check.mjs: run daily, alert when daysLeft is low
import tls from 'node:tls';

const host = process.argv[2] ?? 'example.com';
const socket = tls.connect(
  { host, port: 443, servername: host, ALPNProtocols: ['h2', 'http/1.1'] },
  () => {
    const cert = socket.getPeerCertificate();
    console.log({
      protocol: socket.getProtocol(),
      cipher: socket.getCipher().name,
      alpn: socket.alpnProtocol,
      issuer: cert.issuer.O,
      daysLeft: Math.floor((Date.parse(cert.valid_to) - Date.now()) / 864e5),
    });
    socket.end();
  },
);
socket.setTimeout(5000, () => socket.destroy(new Error('timeout')));
socket.on('error', (err) => {
  console.error(host, err.code ?? err.message);
  process.exitCode = 1;
});
```

**When both sides show ID.** Normally only the server shows a certificate. In **mutual TLS**, or mTLS, the client shows one too. Companies use it between their own services, and with banks.

**Certificate errors in Node.js, and what they mean:**

| Error in Node.js | Likely cause |
| --- | --- |
| `CERT_HAS_EXPIRED` | Renewal failed, or renewed but the server was not reloaded |
| `UNABLE_TO_VERIFY_LEAF_SIGNATURE` | Server does not send the intermediate certificate |
| `ERR_TLS_CERT_ALTNAME_INVALID` | Hostname not covered by the certificate |
| `SELF_SIGNED_CERT_IN_CHAIN` | Private CA or a company proxy that inspects traffic |

The **leaf** in the second row is your own certificate, the last one in the chain. The **altname** in the third is the list of site names written on the certificate.

**The trade-off.** For one round trip you get strong protection. In return you must manage certificates, and you trust that CAs do their job honestly.

### Words you now know

| Word | In one line |
| --- | --- |
| Symmetric | One key locks and opens; fast |
| Asymmetric | A public key and a private key; slower |
| Diffie-Hellman | Agreeing on a secret in public |
| Certificate | The server's ID card |
| CA | The office that issues it |
| Certificate chain | Root vouches for intermediate, which vouches for you |
| SNI | The site name in the first message |
| Forward secrecy | Old recordings stay secret |
| mTLS | Both sides show a certificate |

**Common mistakes**

- Setting `NODE_TLS_REJECT_UNAUTHORIZED=0` to silence an error. This removes authentication, so anyone in the middle can read everything. Add the missing CA with `NODE_EXTRA_CA_CERTS`.
- "Data is encrypted with the certificate." The certificate proves identity. Data uses temporary symmetric keys.
- Testing the chain only in a browser. Browsers often repair a missing intermediate. Node.js and mobile clients may fail.

**Interview questions**

- Beginner: Why does TLS use both asymmetric and symmetric encryption?

  Asymmetric methods let strangers agree on a secret and prove identity, but are slow. Symmetric encryption is very fast but needs a shared key. TLS uses the first to set up the second.
- Intermediate: What exactly does a client check in a certificate?

  That a chain of signatures leads to a trusted root, that the hostname is listed, that today falls within the valid dates, and that the server holds the matching private key, shown by its signature on the handshake. Clients may also check revocation.
- Advanced: A partner's API works in Chrome but your Node.js service reports UNABLE\_TO\_VERIFY\_LEAF\_SIGNATURE. Diagnose it.

  The partner probably sends only its own certificate, without the intermediate. Chrome can fetch or recall the intermediate. Node.js does not. Confirm with `openssl s_client -showcerts`. The right fix is for the partner to send the full chain. As a stopgap, add the intermediate with `NODE_EXTRA_CA_CERTS`. Never disable verification.

**Exercise.** Users in Sydney reach your server in Frankfurt with a 280 ms round trip. Compute the time before the first response byte for a new connection on TLS 1.2 and TLS 1.3, ignoring DNS and server time. Then suppose TLS ends at a CDN node 10 ms from the user, which keeps warm connections to Frankfurt.

- Sample answer

  TLS 1.2: TCP 1 + TLS 2 + HTTP 1 = 4 round trips, 1,120 ms. TLS 1.3: 3 round trips, 840 ms. With the CDN: TCP and TLS cost 20 ms locally. The request then takes 10 ms to the CDN and about 280 ms to Frankfurt, so roughly 310 ms. The content is not even cached. Ending TLS nearby is valuable for API traffic too.
