// Lesson 5: refuse internal addresses before your server opens a user's link.
// Run: node ssrf-guard.mjs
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

export const isInternal = (ip) => internal.check(ip, isIPv4(ip) ? 'ipv4' : 'ipv6');

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const ip of ['8.8.8.8', '10.0.4.17', '169.254.169.254', '172.32.0.5', 'fd00::1']) {
    console.log(ip.padEnd(16), isInternal(ip) ? 'BLOCK' : 'ok');
  }
}
