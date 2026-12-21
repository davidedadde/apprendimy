import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import { BlockList, isIP, type LookupFunction } from "node:net";
import { Agent, fetch as undiciFetch } from "undici";

/**
 * Outbound requests to URLs supplied by users or third parties.
 *
 * Addresses are checked when the socket connects, not only when the URL is
 * parsed, so redirects and DNS rebinding cannot reach the private network.
 */

const MAX_REDIRECTS = 5;

const blocked = new BlockList();
for (const [net, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const) {
  blocked.addSubnet(net, prefix, "ipv4");
}
for (const [net, prefix] of [
  ["::", 96], // unspecified, loopback, IPv4-compatible
  ["64:ff9b::", 96], // NAT64
  ["64:ff9b:1::", 48],
  ["100::", 64],
  ["2001::", 32], // Teredo
  ["2001:db8::", 32],
  ["2002::", 16], // 6to4
  ["fc00::", 7],
  ["fe80::", 10],
  ["fec0::", 10],
  ["ff00::", 8],
] as const) {
  blocked.addSubnet(net, prefix, "ipv6");
}

export class BlockedAddressError extends Error {
  constructor() {
    super("Indirizzo non consentito: l'URL punta a una rete privata.");
    this.name = "BlockedAddressError";
  }
}

/** Opt-out for local development or self-hosted storage on a private network. */
function privateNetworkAllowed() {
  return process.env.ALLOW_PRIVATE_NETWORK_URLS === "true";
}

export function isBlockedAddress(address: string): boolean {
  const family = isIP(address);
  if (!family) return true;
  return blocked.check(address, family === 6 ? "ipv6" : "ipv4");
}

/** Sockets skip DNS lookup for literal IPs, so those are checked here. */
export function assertPublicUrl(raw: string | URL): URL {
  const url = new URL(raw);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Protocollo non consentito");
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host) && isBlockedAddress(host) && !privateNetworkAllowed()) {
    throw new BlockedAddressError();
  }
  return url;
}

/** Drop-in `lookup` for sockets and agents that refuses private addresses. */
export const publicLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (err, result) => {
    const addresses = result as LookupAddress[];
    if (err) return callback(err, "", 0);
    if (
      !privateNetworkAllowed() &&
      addresses.some((a) => isBlockedAddress(a.address))
    ) {
      return callback(new BlockedAddressError(), "", 0);
    }
    if (options.all) return callback(null, addresses);
    callback(null, addresses[0].address, addresses[0].family);
  });
};

const dispatcher = new Agent({ connect: { lookup: publicLookup } });

export async function safeFetch(
  raw: string,
  init: { headers?: Record<string, string>; signal?: AbortSignal } = {}
): Promise<Response> {
  let url = assertPublicUrl(raw);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    let res;
    try {
      res = await undiciFetch(url, { ...init, redirect: "manual", dispatcher });
    } catch (e) {
      // undici wraps connection errors in a generic "fetch failed"
      if (e instanceof Error && e.cause instanceof BlockedAddressError) {
        throw e.cause;
      }
      throw e;
    }
    const location = res.headers.get("location");
    if (![301, 302, 303, 307, 308].includes(res.status) || !location) {
      return res as unknown as Response;
    }
    await res.body?.cancel();
    url = assertPublicUrl(new URL(location, url));
  }
  throw new Error("Troppi redirect");
}
