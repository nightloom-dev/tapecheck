import { ConvexError, v } from "convex/values";
import { checksIn, costOf, dayOf, MOST_A_CHECK_COSTS } from "../../core/credits";
import { DAY } from "../../core/dates";
import type { Doc } from "../_generated/dataModel";
import { env, internalMutation, type MutationCtx, type QueryCtx } from "../_generated/server";

const DEFAULT_LIMIT = 120;

const readDay = (ctx: QueryCtx, day: string) =>
  ctx.db
    .query("creditDays")
    .withIndex("by_day", (q) => q.eq("day", day))
    .unique();

/** What can still be spent: the rest of the day's limit or of the account, whichever is less. `back` is when there will be
 *  more, if that is known. Before the account was asked for the first time only the day counts. */
export async function readBudget(ctx: QueryCtx, now: number) {
  const day = await readDay(ctx, dayOf(now));
  const account = await ctx.db.query("account").first();
  const today = Number(env.DAILY_CREDIT_LIMIT ?? DEFAULT_LIMIT) - (day?.spent ?? 0);
  const renewsAt = account?.renewsAt && account.renewsAt > now ? account.renewsAt : null;
  return {
    left: Math.min(today, account?.left ?? Infinity),
    reserved: day?.reserved ?? 0,
    back: !account || checksIn(account.left) ? Date.parse(dayOf(now + DAY)) : renewsAt,
  };
}

/** Writes down what was spent, and what is held for checks that still run. */
async function change(ctx: MutationCtx, day: string, spent: number, reserved: number) {
  const row = await readDay(ctx, day);
  if (row) await ctx.db.patch("creditDays", row._id, { spent: row.spent + spent, reserved: Math.max(0, row.reserved + reserved) });
  else await ctx.db.insert("creditDays", { day, spent, reserved: Math.max(0, reserved) });
  const account = await ctx.db.query("account").first();
  if (account) await ctx.db.patch("account", account._id, { left: Math.max(0, account.left - spent) });
}

/** Holds the highest price of a check. Two checks cannot take the last credits: Convex runs the mutations one by one. */
export async function reserveCredits(ctx: MutationCtx, now: number): Promise<string> {
  const { left, reserved, back } = await readBudget(ctx, now);
  // Most of what running checks hold comes back.
  if (!checksIn(left - reserved)) throw new ConvexError(checksIn(left) ? { kind: "busy" } : { kind: "credits", back });
  await change(ctx, dayOf(now), 0, MOST_A_CHECK_COSTS);
  return dayOf(now);
}

/** Turns a finished check's reservation into what it really cost. */
export const settleCredits = (ctx: MutationCtx, check: Doc<"checks">) => change(ctx, check.creditDay, costOf(check.costs), -MOST_A_CHECK_COSTS);

/** Pays for one call after a check. False when there is not enough for it. */
export async function spendCredits(ctx: MutationCtx, now: number, cost: number): Promise<boolean> {
  const { left, reserved } = await readBudget(ctx, now);
  if (left - reserved < cost) return false;
  await change(ctx, dayOf(now), cost, 0);
  return true;
}

/** What Firecrawl says about the account. A refusal for want of credits says only that nothing is left. */
export const saveAccount = internalMutation({
  args: { left: v.number(), renewsAt: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const account = await ctx.db.query("account").first();
    if (account) await ctx.db.patch("account", account._id, args);
    else await ctx.db.insert("account", args);
  },
});
