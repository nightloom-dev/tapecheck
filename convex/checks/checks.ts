import { sendEvent, start as startWorkflow, type WorkflowId } from "@convex-dev/workflow";
import { ConvexError, v } from "convex/values";
import { KEPT_FOR } from "../../core/dates";
import { components, internal } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import { internalMutation, mutation, type MutationCtx, query } from "../_generated/server";
import { own, requireDay, requireVisitor, visitorKey } from "../visitors/access";
import { checksIn, costOf, dayOf, MOST_A_CHECK_COSTS, NETWORK_SHARE, PRICE } from "../../core/credits";
import { readBudget, reserveCredits, spendCredits } from "../visitors/credits";
import { mayAsk, takeTurn } from "../visitors/limits";
import { MOST_EXCERPTS, rememberPerson } from "./records";
import { personChosen } from "./run";

const LONGEST_NAME = 80;
const LONGEST_SENTENCE = 600;

type Asked = Pick<Doc<"checks">, "expiresAt" | "visitor" | "recording" | "line" | "statement" | "sample" | "name" | "sentence" | "saidAt" | "seconds" | "topic" | "person" | "rejected">;

function tidy(text: string, longest: number, what: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length < 3 || clean.length > longest) throw new ConvexError({ kind: "input", field: what });
  return clean;
}

/** Limits, credits, the row and the workflow start together or not at all. */
async function begin(ctx: MutationCtx, asked: Asked): Promise<Id<"checks">> {
  const now = Date.now();
  const network = await takeTurn(ctx, asked.sample ? "sampleCheck" : "check", asked.visitor);
  const creditDay = asked.sample ? "" : await reserveCredits(ctx, now);
  const check = await ctx.db.insert("checks", { ...asked, stage: "finding", costs: {}, creditDay, network });
  const workflow: WorkflowId = await startWorkflow(ctx, internal.checks.run.run, { check }, { onComplete: internal.checks.records.close, context: { check } });
  await ctx.db.patch("checks", check, { workflow });
  return check;
}

/** A typed name and sentence. Without a day it was said today. */
export const checkSentence = mutation({
  args: { visitorKey, name: v.string(), sentence: v.string(), saidAt: v.optional(v.number()) },
  returns: v.id("checks"),
  handler: (ctx, args) =>
    begin(ctx, {
      visitor: requireVisitor(args.visitorKey),
      sample: false,
      name: tidy(args.name, LONGEST_NAME, "name"),
      sentence: tidy(args.sentence, LONGEST_SENTENCE, "sentence"),
      saidAt: args.saidAt === undefined ? Date.now() : requireDay(args.saidAt),
      expiresAt: Date.now() + KEPT_FOR,
    }),
});

/** A line of a recording. The speaker has a name by now, because the search needs one. */
export const checkLine = mutation({
  args: { visitorKey, line: v.id("lines"), statement: v.optional(v.id("statements")) },
  returns: v.id("checks"),
  handler: async (ctx, args) => {
    const visitor = requireVisitor(args.visitorKey);
    const line = await ctx.db.get("lines", args.line);
    const recording = own(line && (await ctx.db.get("recordings", line.recording)), visitor);
    const picked = args.statement ? await ctx.db.get("statements", args.statement) : null;
    // A line can get marked at the moment it is clicked. The page shows its first mark by then, so that is what gets checked.
    const marked =
      picked?.line === args.line
        ? picked
        : await ctx.db
            .query("statements")
            .withIndex("by_recording", (q) => q.eq("recording", recording._id))
            .filter((q) => q.eq(q.field("line"), args.line))
            .first();
    const label = marked?.voice ?? line!.label;
    const { name, person } = recording.speakers.find((speaker) => speaker.label === label) ?? {};
    if (!name) throw new ConvexError({ kind: "unnamed", label });
    const sentence = tidy(marked?.sentence ?? line!.text.slice(0, LONGEST_SENTENCE), LONGEST_SENTENCE, "sentence");
    const saidAt = recording.saidAt ?? recording._creationTime;
    // A second click must not pay a second time. The newest check counts, as on the screen.
    let rejected: string[] | undefined;
    const checks = ctx.db.query("checks").withIndex("by_recording", (q) => q.eq("recording", recording._id)).order("desc");
    for await (const check of checks) {
      if (check.line !== args.line || check.sentence !== sentence || check.name !== name || check.saidAt !== saidAt) continue;
      if (check.stage !== "failed" && check.stage !== "nothing") return check._id;
      rejected = check.rejected;
      break;
    }
    return await begin(ctx, {
      visitor,
      recording: recording._id,
      line: args.line,
      statement: marked?._id,
      sample: recording.source === "sample",
      name,
      sentence,
      saidAt,
      // The sentence is a part of the interview and goes with it.
      expiresAt: Math.min(Date.now() + KEPT_FOR, recording.expiresAt),
      seconds: line!.seconds,
      topic: marked?.topic,
      person: person && !rejected?.includes(person.slug) ? person : undefined,
      rejected,
    });
  },
});

/** The answer is about a namesake. Asks once more, without the people the visitor did not mean. */
export const anotherPerson = mutation({
  args: { visitorKey, check: v.id("checks") },
  returns: v.id("checks"),
  handler: async (ctx, args) => {
    const check = own(await ctx.db.get("checks", args.check), requireVisitor(args.visitorKey));
    const { person, stage, rejected = [] } = check;
    if (!person || check.sample || (stage !== "done" && stage !== "nothing")) return check._id;
    await rememberPerson(ctx, check, undefined);
    const { visitor, recording, line, statement, sample, name, sentence, saidAt, seconds, expiresAt } = check;
    // The topic of a marked sentence comes from the interview. Any other was worked out for the wrong person.
    const topic = statement && check.topic;
    return await begin(ctx, { visitor, recording, line, statement, sample, name, sentence, saidAt, seconds, topic, expiresAt, rejected: [...rejected, person.slug] });
  },
});

export const choosePerson = mutation({
  args: { visitorKey, check: v.id("checks"), slug: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const check = own(await ctx.db.get("checks", args.check), requireVisitor(args.visitorKey));
    const person = check.candidates?.find((candidate) => candidate.slug === args.slug);
    if (check.stage !== "asking" || !person) return null;
    await ctx.db.patch("checks", check._id, { person, stage: "searching" });
    await rememberPerson(ctx, check, person);
    await sendEvent(ctx, components.workflow, { ...personChosen, workflowId: check.workflow!, value: null });
    return null;
  },
});

export const stopWaiting = internalMutation({
  args: { check: v.id("checks") },
  handler: async (ctx, args) => {
    const check = await ctx.db.get("checks", args.check);
    if (check?.stage !== "asking") return;
    await sendEvent(ctx, components.workflow, { ...personChosen, workflowId: check.workflow!, error: "Nobody chose a person." });
  },
});

/** Looks up where the episode was published. That is a paid call, so only a click asks for it, and only once. */
export const askOriginal = mutation({
  args: { visitorKey, check: v.id("checks") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const check = own(await ctx.db.get("checks", args.check), requireVisitor(args.visitorKey));
    if (check.sample || check.stage !== "done" || check.costs.episode !== undefined) return null;
    const excerpts = await ctx.db
      .query("excerpts")
      .withIndex("by_check", (q) => q.eq("check", check._id))
      .take(MOST_EXCERPTS);
    const main = excerpts.find((row) => row.quote?.main);
    if (!main) return null;
    const paid = (await mayAsk(ctx, check.network, PRICE.episode)) && (await spendCredits(ctx, Date.now(), PRICE.episode));
    await ctx.db.patch("checks", check._id, { costs: { ...check.costs, episode: paid ? PRICE.episode : 0 } });
    if (paid) await ctx.scheduler.runAfter(0, internal.checks.steps.linkOriginal, { check: check._id, excerpt: main._id, episodeId: main.episodeId });
    else await ctx.db.patch("excerpts", main._id, { original: null });
    return null;
  },
});

const shown = ({ _id, _creationTime, recording, line, statement, sample, name, sentence, saidAt, seconds, stage, failure, person, candidates, rejected, excerptsRead }: Doc<"checks">) => ({
  _id, askedAt: _creationTime, recording, line, statement, sample, name, sentence, saidAt, seconds, stage, failure, person, candidates, rejected, excerptsRead,
});

/** One check with its quotes, oldest first. */
export const open = query({
  args: { visitorKey, check: v.id("checks") },
  handler: async (ctx, args) => {
    const check = own(await ctx.db.get("checks", args.check), requireVisitor(args.visitorKey));
    const excerpts = await ctx.db
      .query("excerpts")
      .withIndex("by_check", (q) => q.eq("check", check._id))
      .take(MOST_EXCERPTS);
    const recording = check.recording ? await ctx.db.get("recordings", check.recording) : null;
    const quotes = excerpts.flatMap(({ quote, ...row }) => (quote ? [{ ...row, quote }] : [])).sort((a, b) => a.publishedAt - b.publishedAt);
    return { ...shown(check), heardIn: recording?.title ?? null, quotes: check.stage === "done" ? quotes : [] };
  },
});

export const mine = query({
  args: { visitorKey },
  handler: async (ctx, args) => {
    const rows = await ctx.db
      .query("checks")
      .withIndex("by_visitor", (q) => q.eq("visitor", requireVisitor(args.visitorKey)))
      .order("desc")
      .take(20);
    return rows.map(shown);
  },
});

/** How many real checks this visitor can make today for sure, and when there will be more. A query does not know the
 *  network, so the visitor's own checks stand for it. */
export const budget = query({
  args: { visitorKey },
  returns: v.object({ left: v.number(), back: v.union(v.number(), v.null()) }),
  handler: async (ctx, args) => {
    const { left, back } = await readBudget(ctx, Date.now());
    const checks = await ctx.db
      .query("checks")
      .withIndex("by_visitor", (q) => q.eq("visitor", requireVisitor(args.visitorKey)))
      .order("desc")
      .take(20);
    const own = checks
      .filter((check) => check.creditDay === dayOf(Date.now()))
      .reduce((sum, { stage, costs }) => sum + (["done", "nothing", "failed"].includes(stage) ? costOf(costs) : MOST_A_CHECK_COSTS), 0);
    return { left: checksIn(Math.min(left, NETWORK_SHARE - own)), back };
  },
});
