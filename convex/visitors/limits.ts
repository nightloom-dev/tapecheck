import { DAY, HOUR, RateLimiter } from "@convex-dev/rate-limiter";
import { ConvexError } from "convex/values";
import { MOST_A_CHECK_COSTS, NETWORK_SHARE } from "../../core/credits";
import { networkOf } from "../../core/network";
import { components } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";

const limiter = new RateLimiter(components.rateLimiter, {
  check: { kind: "token bucket", rate: 6, period: HOUR, capacity: 4 },
  sampleCheck: { kind: "token bucket", rate: 20, period: HOUR, capacity: 10 },
  recording: { kind: "token bucket", rate: 4, period: HOUR, capacity: 3 },
  // A lost connection needs a new token.
  token: { kind: "token bucket", rate: 6, period: HOUR, capacity: 5 },
  // A new visitor key is free and a new network is not, so one network cannot use up what is there for everyone.
  // Real checks are few, so a network's share of them is counted in credits, from midnight UTC like the day's limit.
  checkNetwork: { kind: "fixed window", rate: NETWORK_SHARE, period: DAY, start: 0 },
  sampleCheckNetwork: { kind: "fixed window", rate: 80, period: DAY },
  recordingNetwork: { kind: "fixed window", rate: 8, period: DAY },
  tokenNetwork: { kind: "fixed window", rate: 14, period: DAY },
  readingsNetwork: { kind: "fixed window", rate: 400, period: DAY },
  // These protect the accounts behind the service.
  allSampleChecks: { kind: "fixed window", rate: 400, period: DAY },
  allRecordings: { kind: "fixed window", rate: 40, period: DAY },
  allTokens: { kind: "fixed window", rate: 60, period: DAY },
  allReadings: { kind: "fixed window", rate: 1000, period: DAY },
  // The sample goes on working when the interviews have used up theirs.
  allSampleReadings: { kind: "fixed window", rate: 500, period: DAY },
  // Twenty minutes of fast talk are 25,000 characters and 150 readings.
  readings: { kind: "fixed window", rate: 160, period: DAY },
  characters: { kind: "fixed window", rate: 60_000, period: DAY },
});

type Limited = "check" | "sampleCheck" | "recording" | "token";
const SHARED = { check: null, sampleCheck: "allSampleChecks", recording: "allRecordings", token: "allTokens" } as const;

/** Undefined when the address of the request is not known. */
export const networkNow = async (ctx: MutationCtx) => (await networkOf((await ctx.meta.getRequestMetadata()).ip, Date.now())) ?? undefined;

/** Returns the visitor's network, where one is known. */
export async function takeTurn(ctx: MutationCtx, what: Limited, visitor: string): Promise<string | undefined> {
  const refuse = ({ ok, retryAfter }: { ok: boolean; retryAfter?: number }) => {
    if (!ok) throw new ConvexError({ kind: "limit", retryAfter });
  };
  refuse(await limiter.limit(ctx, what, { key: visitor }));
  const network = await networkNow(ctx);
  if (network) refuse(await limiter.limit(ctx, `${what}Network`, { key: network, count: what === "check" ? MOST_A_CHECK_COSTS : 1 }));
  const shared = SHARED[what];
  if (shared) refuse(await limiter.limit(ctx, shared));
  return network;
}

/** A network's share pays for the longest check at the start, and gets back what the check did not need. */
export async function returnShare(ctx: MutationCtx, network: string | undefined, spent: number): Promise<void> {
  if (network && spent < MOST_A_CHECK_COSTS) await limiter.credit(ctx, "checkNetwork", { key: network, count: MOST_A_CHECK_COSTS - spent });
}

/** Whether a network's share still pays for one call after a check. */
export const mayAsk = async (ctx: MutationCtx, network: string | undefined, cost: number) =>
  !network || (await limiter.limit(ctx, "checkNetwork", { key: network, count: cost })).ok;

/** Whether a line still fits into its recording. */
export const mayHear = async (ctx: MutationCtx, recording: Id<"recordings">, characters: number) =>
  (await limiter.limit(ctx, "characters", { key: recording, count: characters })).ok;

/** Whether Claude may read a recording once more. Without it lines stay unmarked, and can still be checked by hand. */
export const mayRead = async (ctx: MutationCtx, { recording, network }: Doc<"readings">, sample: boolean) =>
  (await limiter.limit(ctx, "readings", { key: recording })).ok &&
  (!network || (await limiter.limit(ctx, "readingsNetwork", { key: network })).ok) &&
  (await limiter.limit(ctx, sample ? "allSampleReadings" : "allReadings")).ok;
