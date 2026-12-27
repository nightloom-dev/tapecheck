import { env } from "../_generated/server";

const TIMEOUT = 45_000;

/** The archive said no and would say no again: a wrong request, no credits left, or no access. */
export class ArchiveRefused extends Error {}

type Tool = "entities/search" | "podcasts/episodes/search" | "podcasts/episodes/list" | "podcasts/episode";

/** The same words always give the same id. Firecrawl replays a finished request with a known id for free,
 *  so a step that runs again after a crash is not charged again. */
export async function requestId(words: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(words));
  const hex = [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

export async function askArchive(tool: Tool, options: Record<string, unknown>, id: string): Promise<{ data: unknown; cost: number }> {
  const reply = await fetch(`${env.FIRECRAWL_URL ?? "https://api.firecrawl.dev"}/v2/scrape`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${env.FIRECRAWL_API_KEY ?? ""}`,
      "content-type": "application/json",
      "x-request-id": id,
    },
    body: JSON.stringify({ alexandria: { provider: "particle", capability: tool, options } }),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  // 408 and 409 mean the first attempt is still running, 429 means too fast. The others will not change.
  if (reply.status >= 400 && reply.status < 500 && ![408, 409, 429].includes(reply.status)) {
    throw new ArchiveRefused(`${tool}: ${reply.status}`);
  }
  if (!reply.ok) throw new Error(`${tool}: ${reply.status}`);
  const body = (await reply.json()) as { data?: { alexandria?: { data?: unknown; error?: unknown; creditsCost?: number }[] } };
  const result = body.data?.alexandria?.[0];
  if (!result || result.error) throw new ArchiveRefused(`${tool}: the tool returned an error`);
  return { data: result.data, cost: result.creditsCost ?? 0 };
}
