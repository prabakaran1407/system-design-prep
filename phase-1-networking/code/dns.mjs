// Lesson 7: the two ways Node.js asks DNS.
// Run: node dns.mjs example.com
import dns from 'node:dns/promises';

const host = process.argv[2] ?? 'example.com';

// Uses the operating system, hosts file included. HTTP clients use this.
console.log('lookup  ', await dns.lookup(host, { all: true }));

// Sends a real DNS query and shows the TTL. Ignores the hosts file.
console.log('resolve4', await dns.resolve4(host, { ttl: true }));
