import { sendEvent, start as startWorkflow, type WorkflowId } from "@convex-dev/workflow";
import { ConvexError, v } from "convex/values";
import { KEPT_FOR } from "../../core/dates";
import { components, internal } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import { internalMutation, mutation, type MutationCtx, query } from "../_generated/server";
import { own, requireDay, requireVisitor, visitorKey } from "../visitors/access";
import { hasCredits, reserveCredits } from "../visitors/credits";
import { takeTurn } from "../visitors/limits";
import { MOST_EXCERPTS } from "./records";
import { personChosen } from "./run";

const LONGEST_NAME = 80;
const LONGEST_SENTENCE = 600;

type Asked = Pick<Doc<"checks">, "expiresAt" | "visitor" | "recording" | "line" | "statement" | "sample" | "name" | "sentence" | "saidAt" | "seconds" | "topic" | "rejected">;

function tidy(text: string, longest: number, what: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length < 3 || clean.length > longest) throw new ConvexError({ kind: "input", field: what });
  return clean;
}

/** Limits, credits, the row and the workflow start together or not at all. */
async function begin(ctx: MutationCtx, asked: Asked): Promise<Id<"checks">> {
  const now = Date.now();
  await takeTurn(ctx, asked.sample ? "sampleCheck" : "check", asked.visitor);
  const creditDay = asked.sample ? "" : await reserveCredits(ctx, now);
  const check = await ctx.db.insert("checks", { ...asked, stage: "finding", costs: {}, creditDay });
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
    const name = recording.speakers.find((speaker) => speaker.label === label)?.name;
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
      rejected,
    });
  },
});

/** The answer is about a namesake. Asks once more, without the people the visitor did not mean. */
export const anotherPerson = mutation({
  args: { visitorKey, check: v.id("checks") },
  returns: v.id("checks"),
  handler: async (ctx, args) => {
    const { _id, person, stage, rejected = [], ...check } = own(await ctx.db.get("checks", args.check), requireVisitor(args.visitorKey));
    if (!person || check.sample || (stage !== "done" && stage !== "nothing")) return _id;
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

/** The first screen says so before anybody types. */
export const available = query({ args: {}, returns: v.boolean(), handler: (ctx) => hasCredits(ctx, Date.now()) });
