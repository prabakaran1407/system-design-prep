// Lesson 1: every network your computer is joined to.
// Run: node interfaces.mjs
import { networkInterfaces } from 'node:os';

for (const [name, addresses] of Object.entries(networkInterfaces())) {
  for (const a of addresses) console.log(name, a.family, a.cidr);
}
