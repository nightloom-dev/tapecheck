import { ConvexError } from "convex/values";
import { canAffordCheck, dayOf, MOST_A_CHECK_COSTS } from "../../core/credits";
import type { Doc } from "../_generated/dataModel";
import { env, type MutationCtx, type QueryCtx } from "../_generated/server";

const DEFAULT_LIMIT = 120;

const readDay = (ctx: QueryCtx, day: string) =>
  ctx.db
    .query("creditDays")
    .withIndex("by_day", (q) => q.eq("day", day))
    .unique();

const dayAllows = (spent = 0, reserved = 0) => canAffordCheck({ spent, reserved }, Number(env.DAILY_CREDIT_LIMIT ?? DEFAULT_LIMIT));

/** Whether real checks are possible today. Most of what running checks hold comes back, so only spent credits count. */
export const hasCredits = async (ctx: QueryCtx, now: number) => dayAllows((await readDay(ctx, dayOf(now)))?.spent);

/** Holds the highest price of a check. Two checks cannot take the last credits: Convex runs the mutations one by one. */
export async function reserveCredits(ctx: MutationCtx, now: number): Promise<string> {
  const day = dayOf(now);
  const row = await readDay(ctx, day);
  if (!dayAllows(row?.spent, row?.reserved)) throw new ConvexError({ kind: dayAllows(row?.spent) ? "busy" : "credits" });
  if (row) await ctx.db.patch("creditDays", row._id, { reserved: row.reserved + MOST_A_CHECK_COSTS });
  else await ctx.db.insert("creditDays", { day, spent: 0, reserved: MOST_A_CHECK_COSTS });
  return day;
}

/** Turns a finished check's reservation into what it really cost. */
export async function settleCredits(ctx: MutationCtx, check: Doc<"checks">): Promise<void> {
  const row = await readDay(ctx, check.creditDay);
  if (!row) return;
  const spent = Object.values(check.costs).reduce((sum, cost) => sum + cost, 0);
  await ctx.db.patch("creditDays", row._id, {
    spent: row.spent + spent,
    reserved: Math.max(0, row.reserved - MOST_A_CHECK_COSTS),
  });
}
