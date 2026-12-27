import { cancel, cleanup } from "@convex-dev/workflow";
import { cronJobs } from "convex/server";
import { components, internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { internalMutation, type MutationCtx } from "./_generated/server";

/** Rows per run. When more is left, the next run starts at once. */
const AT_ONCE = 20;

const crons = cronJobs();
crons.interval("erase what is older than a day", { minutes: 15 }, internal.crons.eraseExpired, {});
export default crons;

async function eraseCheck(ctx: MutationCtx, check: Doc<"checks">) {
  if (check.workflow && !["done", "nothing", "failed"].includes(check.stage)) {
    await cancel(ctx, components.workflow, check.workflow);
    await cleanup(ctx, components.workflow, check.workflow);
  }
  for await (const row of ctx.db.query("excerpts").withIndex("by_check", (q) => q.eq("check", check._id))) await ctx.db.delete("excerpts", row._id);
  await ctx.db.delete("checks", check._id);
}

async function eraseRecording(ctx: MutationCtx, { _id }: Doc<"recordings">) {
  for await (const row of ctx.db.query("statements").withIndex("by_recording", (q) => q.eq("recording", _id))) await ctx.db.delete("statements", row._id);
  for await (const row of ctx.db.query("readings").withIndex("by_recording", (q) => q.eq("recording", _id))) await ctx.db.delete("readings", row._id);
  for await (const row of ctx.db.query("lines").withIndex("by_recording_and_order", (q) => q.eq("recording", _id))) await ctx.db.delete("lines", row._id);
  await ctx.db.delete("recordings", _id);
}

export const eraseExpired = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const checks = await ctx.db.query("checks").withIndex("by_expiry", (q) => q.lt("expiresAt", now)).take(AT_ONCE);
    for (const check of checks) await eraseCheck(ctx, check);
    const recordings = await ctx.db.query("recordings").withIndex("by_expiry", (q) => q.lt("expiresAt", now)).take(AT_ONCE);
    for (const recording of recordings) await eraseRecording(ctx, recording);
    if (checks.length === AT_ONCE || recordings.length === AT_ONCE) await ctx.scheduler.runAfter(0, internal.crons.eraseExpired, {});
  },
});
