import { DAY, HOUR, RateLimiter } from "@convex-dev/rate-limiter";
import { ConvexError } from "convex/values";
import { components } from "../_generated/api";
import type { MutationCtx } from "../_generated/server";

const limiter = new RateLimiter(components.rateLimiter, {
  check: { kind: "token bucket", rate: 6, period: HOUR, capacity: 4 },
  sampleCheck: { kind: "token bucket", rate: 20, period: HOUR, capacity: 10 },
  recording: { kind: "token bucket", rate: 4, period: HOUR, capacity: 3 },
  // A lost connection needs a new token.
  token: { kind: "token bucket", rate: 6, period: HOUR, capacity: 5 },
  // A new visitor key is free, so these protect the shared accounts.
  allSampleChecks: { kind: "fixed window", rate: 400, period: DAY },
  allRecordings: { kind: "fixed window", rate: 40, period: DAY },
  allTokens: { kind: "fixed window", rate: 60, period: DAY },
});

type Limited = "check" | "sampleCheck" | "recording" | "token";
const SHARED = { check: null, sampleCheck: "allSampleChecks", recording: "allRecordings", token: "allTokens" } as const;

export async function takeTurn(ctx: MutationCtx, what: Limited, visitor: string): Promise<void> {
  const mine = await limiter.limit(ctx, what, { key: visitor });
  const shared = SHARED[what];
  const everyone = mine.ok && shared ? await limiter.limit(ctx, shared) : mine;
  if (!everyone.ok) throw new ConvexError({ kind: "limit", retryAfter: everyone.retryAfter });
}
