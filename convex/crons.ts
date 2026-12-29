import { cancel, cleanup } from "@convex-dev/workflow";
import { cronJobs } from "convex/server";
import { v } from "convex/values";
import { components, internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { env, internalAction, internalMutation, type MutationCtx } from "./_generated/server";
import { readAccount } from "./archive/firecrawl";

/** Rows per run. When more is left, the next run starts as soon as these are gone. */
const AT_ONCE = 50;
const NEXT_RUN = 5000;

const crons = cronJobs();
crons.interval("erase what is older than a day", { minutes: 15 }, internal.crons.eraseExpired, {});
crons.interval("ask what is left on the archive account", { hours: 1 }, internal.crons.askAccount, {});
export default crons;

export const askAccount = internalAction({
  args: {},
  handler: async (ctx) => {
    if (env.FIRECRAWL_API_KEY) await ctx.runMutation(internal.visitors.credits.saveAccount, await readAccount());
  },
});

async function eraseCheck(ctx: MutationCtx, check: Doc<"checks">) {
  if (check.workflow && !["done", "nothing", "failed"].includes(check.stage)) {
    await cancel(ctx, components.workflow, check.workflow);
    await cleanup(ctx, components.workflow, check.workflow);
  }
  for await (const row of ctx.db.query("excerpts").withIndex("by_check", (q) => q.eq("check", check._id))) await ctx.db.delete("excerpts", row._id);
  await ctx.db.delete("checks", check._id);
}

async function emptyRecording(ctx: MutationCtx, _id: Id<"recordings">) {
  for await (const row of ctx.db.query("statements").withIndex("by_recording", (q) => q.eq("recording", _id))) await ctx.db.delete("statements", row._id);
  for await (const row of ctx.db.query("readings").withIndex("by_recording", (q) => q.eq("recording", _id))) await ctx.db.delete("readings", row._id);
  for await (const row of ctx.db.query("lines").withIndex("by_recording_and_order", (q) => q.eq("recording", _id))) await ctx.db.delete("lines", row._id);
}

/** Before the sample plays again. */
export const emptySample = internalMutation({
  args: { recording: v.id("recordings") },
  handler: async (ctx, { recording }) => {
    for await (const check of ctx.db.query("checks").withIndex("by_recording", (q) => q.eq("recording", recording))) await eraseCheck(ctx, check);
    await emptyRecording(ctx, recording);
  },
});

/** A long interview is a lot of text, so every row goes in a transaction of its own and one that fails holds up no other. */
export const eraseOne = internalMutation({
  args: { row: v.union(v.object({ check: v.id("checks") }), v.object({ recording: v.id("recordings") })) },
  handler: async (ctx, { row }) => {
    const check = "check" in row ? await ctx.db.get("checks", row.check) : null;
    if (check) await eraseCheck(ctx, check);
    const recording = "recording" in row ? await ctx.db.get("recordings", row.recording) : null;
    if (!recording) return;
    await emptyRecording(ctx, recording._id);
    await ctx.db.delete("recordings", recording._id);
  },
});

export const eraseExpired = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const checks = await ctx.db.query("checks").withIndex("by_expiry", (q) => q.lt("expiresAt", now)).take(AT_ONCE);
    const recordings = await ctx.db.query("recordings").withIndex("by_expiry", (q) => q.lt("expiresAt", now)).take(AT_ONCE);
    const rows = [...checks.map(({ _id }) => ({ check: _id })), ...recordings.map(({ _id }) => ({ recording: _id }))];
    for (const row of rows) await ctx.scheduler.runAfter(0, internal.crons.eraseOne, { row });
    if (checks.length === AT_ONCE || recordings.length === AT_ONCE) await ctx.scheduler.runAfter(NEXT_RUN, internal.crons.eraseExpired, {});
  },
});
