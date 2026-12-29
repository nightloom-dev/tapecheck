import { v } from "convex/values";
import { findSentence } from "../../core/quotes";
import { SAMPLE_INTERVIEW } from "../../core/sample";
import { freeLabel, NOBODY } from "../../core/turns";
import { internal } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import { internalMutation, internalQuery, mutation, type MutationCtx, type QueryCtx } from "../_generated/server";
import { own, requireVisitor, visitorKey } from "../visitors/access";
import { mayHear, mayRead } from "../visitors/limits";

/** About an hour of talk. */
export const MOST_LINES = 600;
/** A new connection starts its letters again, so one voice can have several. */
const MOST_SPEAKERS = 30;
const LONGEST_LINE = 4000;

/** Claude reads new lines in groups, at most this often. The first group is small, so the first marks come soon. */
const READ_EVERY = 8_000;
const FIRST_READ = 4_000;

/** The sample is an interview played fast. Its marks are ready, so nothing waits for more lines and no limit is needed. */
const SAMPLE_LINE_EVERY = 900;

/** Longer than any reading takes. After that it was lost, for example in a restart, and the next line asks again. */
const LOST_AFTER = 5 * 60_000;
const isRead = ({ askedAt }: Doc<"readings">) => askedAt !== undefined && Date.now() - askedAt < LOST_AFTER;

const CONTEXT = 4;
const CONTEXT_LENGTH = 400;
const AT_ONCE = 40;

const recording = v.id("recordings");

const readingOf = (ctx: QueryCtx, id: Id<"recordings">) =>
  ctx.db
    .query("readings")
    .withIndex("by_recording", (q) => q.eq("recording", id))
    .unique();

async function readSoon(ctx: MutationCtx, row: Doc<"recordings">, reading: Doc<"readings">) {
  const sample = row.source === "sample";
  const allowed = sample || (await mayRead(ctx, reading));
  const wait = sample ? 0 : reading.readThrough < 0 ? FIRST_READ : READ_EVERY;
  if (allowed) await ctx.scheduler.runAfter(wait, internal.listening.marking.markRecording, { recording: row._id, sample });
  await ctx.db.patch("readings", reading._id, { askedAt: allowed ? Date.now() : undefined });
}

/** A finished turn from AssemblyAI. The browser numbers them, so sending one twice changes nothing. */
export const add = mutation({
  args: { visitorKey, recording, order: v.number(), label: v.string(), seconds: v.number(), text: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const row = own(await ctx.db.get("recordings", args.recording), requireVisitor(args.visitorKey));
    const text = args.text.trim().slice(0, LONGEST_LINE);
    const label = args.label.slice(0, 12);
    if (row.source === "sample" || row.finished || !text || !Number.isInteger(args.order) || args.order < 0 || args.order >= MOST_LINES) return null;
    const existing = await ctx.db
      .query("lines")
      .withIndex("by_recording_and_order", (q) => q.eq("recording", row._id).eq("order", args.order))
      .unique();
    if (existing || !(await mayHear(ctx, row._id, text.length))) return null;
    await ctx.db.insert("lines", { recording: row._id, order: args.order, label, seconds: Math.max(0, args.seconds), text });
    if (label !== NOBODY && !row.speakers.some((speaker) => speaker.label === label) && row.speakers.length < MOST_SPEAKERS) {
      await ctx.db.patch("recordings", row._id, { speakers: [...row.speakers, { label }] });
    }
    const reading = await readingOf(ctx, row._id);
    if (reading && !isRead(reading)) await readSoon(ctx, row, reading);
    return null;
  },
});

/** The visitor says who spoke a marked sentence, or a whole line. Without a label it was somebody who has no voice of
 *  their own yet. */
export const setVoice = mutation({
  args: { visitorKey, line: v.id("lines"), statement: v.optional(v.id("statements")), label: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const visitor = requireVisitor(args.visitorKey);
    const line = await ctx.db.get("lines", args.line);
    const row = own(line && (await ctx.db.get("recordings", line.recording)), visitor);
    const labels = row.speakers.map((speaker) => speaker.label);
    const label = args.label ?? freeLabel(labels);
    if (row.source === "sample" || !label || (args.label && !labels.includes(label))) return null;
    if (!args.label) await ctx.db.patch("recordings", row._id, { speakers: [...row.speakers, { label }] });
    const statement = args.statement ? await ctx.db.get("statements", args.statement) : null;
    if (statement?.line === args.line) await ctx.db.patch("statements", statement._id, { voice: label, fits: undefined });
    else await ctx.db.patch("lines", args.line, { label });
    return null;
  },
});

/** Says the next line of the sample. */
export const replay = internalMutation({
  args: { recording, order: v.number() },
  handler: async (ctx, args) => {
    const row = await ctx.db.get("recordings", args.recording);
    const reading = await readingOf(ctx, args.recording);
    const [seconds, label, text] = SAMPLE_INTERVIEW.lines[args.order]!;
    if (!row || !reading) return;
    await ctx.db.insert("lines", { recording: row._id, order: args.order, label, seconds, text });
    if (!isRead(reading)) await readSoon(ctx, row, reading);
    if (args.order + 1 === SAMPLE_INTERVIEW.lines.length) await ctx.db.patch("recordings", row._id, { finished: true });
    else await ctx.scheduler.runAfter(SAMPLE_LINE_EVERY, internal.listening.lines.replay, { recording: row._id, order: args.order + 1 });
  },
});

/** Lines Claude has not read yet, with a few before them for context. */
export const takeUnread = internalQuery({
  args: { recording },
  handler: async (ctx, args) => {
    const reading = await readingOf(ctx, args.recording);
    if (!reading) return [];
    const lines = await ctx.db
      .query("lines")
      .withIndex("by_recording_and_order", (q) => q.eq("recording", args.recording).gt("order", reading.readThrough - CONTEXT))
      .take(AT_ONCE);
    return lines.map((line) => {
      const fresh = line.order > reading.readThrough;
      return { ...line, fresh, text: fresh ? line.text : line.text.slice(-CONTEXT_LENGTH) };
    });
  },
});

/** `heard` is the label Claude was shown, `voice` the one it says the words fit. */
const found = v.object({ line: v.id("lines"), heard: v.string(), sentence: v.string(), topic: v.string(), voice: v.string() });

export const saveMarks = internalMutation({
  args: { recording, last: v.id("lines"), statements: v.array(found), names: v.array(v.object({ label: v.string(), name: v.string() })) },
  handler: async (ctx, args) => {
    const row = await ctx.db.get("recordings", args.recording);
    const reading = await readingOf(ctx, args.recording);
    const last = await ctx.db.get("lines", args.last);
    // The sample may have started again while its last lines were read.
    if (!row || !reading || !last || last.order <= reading.readThrough) return;
    const checks = await ctx.db
      .query("checks")
      .withIndex("by_recording", (q) => q.eq("recording", row._id))
      .take(50);
    for (const statement of args.statements) {
      const line = await ctx.db.get("lines", statement.line);
      if (line?.recording !== row._id) continue;
      // A line that was checked as a whole stays whole. A mark would cut it, and its answer would be lost from sight.
      if (checks.some((check) => check.line === line._id)) continue;
      const sentence = findSentence(line.text, statement.sentence);
      const { heard, voice, topic } = statement;
      // Nobody can correct a voice in the sample, and what the visitor said meanwhile counts more than what Claude thinks.
      const doubted = row.source !== "sample" && heard === line.label && voice !== heard;
      const fits = doubted && row.speakers.some(({ label }) => label === voice) ? voice : undefined;
      if (sentence) await ctx.db.insert("statements", { recording: row._id, line: line._id, sentence, topic, fits });
    }
    const suggested = new Map(args.names.map(({ label, name }) => [label, name.trim().slice(0, 80)]));
    // The first suggestion stays: a later one could change under the visitor's hands.
    const speakers = row.speakers.map((speaker) =>
      speaker.name || speaker.suggested || !suggested.get(speaker.label) ? speaker : { ...speaker, suggested: suggested.get(speaker.label) },
    );
    if (args.names.length) await ctx.db.patch("recordings", row._id, { speakers });

    const next = await ctx.db
      .query("lines")
      .withIndex("by_recording_and_order", (q) => q.eq("recording", row._id).gt("order", last.order))
      .first();
    await ctx.db.patch("readings", reading._id, { readThrough: last.order, askedAt: undefined });
    if (next) await readSoon(ctx, row, { ...reading, readThrough: last.order });
  },
});
