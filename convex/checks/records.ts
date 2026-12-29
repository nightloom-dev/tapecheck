import { cleanup, vResultValidator, vWorkflowId } from "@convex-dev/workflow";
import { v } from "convex/values";
import { components, internal } from "../_generated/api";
import type { Doc } from "../_generated/dataModel";
import { internalMutation, internalQuery, type MutationCtx } from "../_generated/server";
import { costOf } from "../../core/credits";
import type { Person } from "../../core/quotes";
import schema, { failure, line, person, stage } from "../schema";
import { settleCredits } from "../visitors/credits";
import { returnShare } from "../visitors/limits";

/** An open question holds credits that others could use. */
const ANSWER_WITHIN = 5 * 60 * 1000;

const check = v.id("checks");

/** Two searches of 15 episodes, some with more than one stretch of talk. */
export const MOST_EXCERPTS = 60;

export const read = internalQuery({
  args: { check },
  returns: schema.doc("checks"),
  handler: async (ctx, args) => {
    const row = await ctx.db.get("checks", args.check);
    if (!row) throw new Error("The check was erased.");
    return row;
  },
});

export const excerpts = internalQuery({
  args: { check },
  handler: (ctx, args) =>
    ctx.db
      .query("excerpts")
      .withIndex("by_check", (q) => q.eq("check", args.check))
      .take(MOST_EXCERPTS),
});

export const enter = internalMutation({
  args: { check, stage },
  handler: async (ctx, args) => ctx.db.patch("checks", args.check, { stage: args.stage }),
});

export const fail = internalMutation({
  args: { check, failure },
  handler: async (ctx, args) => ctx.db.patch("checks", args.check, { stage: "failed", failure: args.failure }),
});

export const pay = internalMutation({
  args: { check, step: v.string(), cost: v.number() },
  handler: async (ctx, args) => {
    const row = await ctx.db.get("checks", args.check);
    if (row) await ctx.db.patch("checks", row._id, { costs: { ...row.costs, [args.step]: args.cost } });
  },
});

/** The interview keeps who a voice is in the archive. Its next sentence needs no lookup and no second question. */
export async function rememberPerson(ctx: MutationCtx, { recording: id, name }: Doc<"checks">, person: Person | undefined) {
  const recording = id && (await ctx.db.get("recordings", id));
  if (!recording) return;
  await ctx.db.patch("recordings", recording._id, { speakers: recording.speakers.map((one) => (one.name === name ? { ...one, person } : one)) });
}

export const setPerson = internalMutation({
  args: { check, person },
  handler: async (ctx, args) => {
    const row = await ctx.db.get("checks", args.check);
    if (!row) return;
    await ctx.db.patch("checks", row._id, { person: args.person });
    await rememberPerson(ctx, row, args.person);
  },
});

/** Several people fit the name. The workflow sleeps until the visitor chooses, but not for ever. */
export const askWhichPerson = internalMutation({
  args: { check, candidates: v.array(person) },
  handler: async (ctx, args) => {
    await ctx.db.patch("checks", args.check, { stage: "asking", candidates: args.candidates });
    await ctx.scheduler.runAfter(ANSWER_WITHIN, internal.checks.checks.stopWaiting, { check: args.check });
  },
});

export const setTopic = internalMutation({
  args: { check, topic: v.string() },
  handler: async (ctx, args) => ctx.db.patch("checks", args.check, { topic: args.topic }),
});

const excerpt = v.object({
  episodeId: v.string(),
  show: v.string(),
  episode: v.string(),
  hosts: v.array(v.string()),
  publishedAt: v.number(),
  link: v.string(),
  lines: v.array(line),
});

/** Replaces what an interrupted attempt may have left behind. */
export const saveExcerpts = internalMutation({
  args: { check, excerpts: v.array(excerpt) },
  handler: async (ctx, args) => {
    const old = ctx.db.query("excerpts").withIndex("by_check", (q) => q.eq("check", args.check));
    for await (const row of old) await ctx.db.delete("excerpts", row._id);
    const excerpts = args.excerpts.slice(0, MOST_EXCERPTS);
    for (const row of excerpts) await ctx.db.insert("excerpts", { check: args.check, ...row });
    await ctx.db.patch("checks", args.check, { excerptsRead: excerpts.length });
  },
});

const quote = v.object({ first: v.number(), last: v.number(), main: v.boolean() });

/** Keeps the quotes with the lines around them and erases the rest of the archive's answer at once. */
export const keepQuotes = internalMutation({
  args: { check, quotes: v.array(v.object({ excerpt: v.id("excerpts"), lines: v.array(line), quote })) },
  handler: async (ctx, args) => {
    const kept = new Map(args.quotes.map((row) => [row.excerpt, row]));
    const all = ctx.db.query("excerpts").withIndex("by_check", (q) => q.eq("check", args.check));
    for await (const row of all) {
      const found = kept.get(row._id);
      if (found) await ctx.db.patch("excerpts", row._id, { lines: found.lines, quote: found.quote });
      else await ctx.db.delete("excerpts", row._id);
    }
  },
});

export const setOriginal = internalMutation({
  args: { excerpt: v.id("excerpts"), original: v.union(v.string(), v.null()) },
  handler: async (ctx, args) => ctx.db.patch("excerpts", args.excerpt, { original: args.original }),
});

/** Runs once when the workflow ends in any way, and removes its journal. */
export const close = internalMutation({
  args: { workflowId: vWorkflowId, result: vResultValidator, context: v.object({ check }) },
  handler: async (ctx, args) => {
    await cleanup(ctx, components.workflow, args.workflowId);
    const row = await ctx.db.get("checks", args.context.check);
    if (!row) return;
    if (!row.sample) {
      await settleCredits(ctx, row);
      await returnShare(ctx, row.network, costOf(row.costs));
    }
    if (args.result.kind !== "success" && row.stage !== "failed") {
      await ctx.db.patch("checks", row._id, { stage: "failed", failure: row.failure ?? "archive" });
    }
  },
});
