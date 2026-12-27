import { dayOf } from "./credits";

/** A name for the visitor's network that is good for one day and is not their address. The last part of an IPv6 address is
 *  free to change, so it is left out. Null on the developer's own computer. */
export async function networkOf(ip: string | null, now: number): Promise<string | null> {
  if (!ip || ip === "::1" || ip.startsWith("127.")) return null;
  const network = ip.includes(":") ? ip.split(":").slice(0, 4).join(":") : ip;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${dayOf(now)} ${network}`));
  return Array.from(new Uint8Array(digest).slice(0, 12), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
