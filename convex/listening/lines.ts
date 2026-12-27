import { v } from "convex/values";
import { findSentence } from "../../core/quotes";
import { NOBODY } from "../../core/turns";
import { internal } from "../_generated/api";
import { internalMutation, internalQuery, mutation } from "../_generated/server";
import { own, requireVisitor, visitorKey } from "../visitors/access";

/** About an hour of talk. */
export const MOST_LINES = 600;
const MOST_SPEAKERS = 10;
const LONGEST_LINE = 4000;

/** Claude reads new lines in groups, at most this often. The first group is small, so the first marks come soon. */
const READ_EVERY = 15_000;
const FIRST_READ = 4_000;
const CONTEXT = 4;
const AT_ONCE = 40;

const recording = v.id("recordings");

/** A finished turn from AssemblyAI. The browser numbers them, so sending one twice changes nothing. */
export const add = mutation({
  args: { visitorKey, recording, order: v.number(), label: v.string(), seconds: v.number(), text: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const row = own(await ctx.db.get("recordings", args.recording), requireVisitor(args.visitorKey));
    const text = args.text.trim().slice(0, LONGEST_LINE);
    const label = args.label.slice(0, 12);
    if (row.source === "sample" || !text || !Number.isInteger(args.order) || args.order < 0 || args.order >= MOST_LINES) return null;
    const existing = await ctx.db
      .query("lines")
      .withIndex("by_recording_and_order", (q) => q.eq("recording", row._id).eq("order", args.order))
      .unique();
    if (existing) return null;
    await ctx.db.insert("lines", { recording: row._id, order: args.order, label, seconds: Math.max(0, args.seconds), text });
    if (label !== NOBODY && !row.speakers.some((speaker) => speaker.label === label) && row.speakers.length < MOST_SPEAKERS) {
      await ctx.db.patch("recordings", row._id, { speakers: [...row.speakers, { label }] });
    }
    const reading = await ctx.db
      .query("readings")
      .withIndex("by_recording", (q) => q.eq("recording", row._id))
      .unique();
    if (reading && !reading.scheduled) {
      await ctx.db.patch("readings", reading._id, { scheduled: true });
      await ctx.scheduler.runAfter(reading.readThrough < 0 ? FIRST_READ : READ_EVERY, internal.listening.marking.markRecording, { recording: row._id });
    }
    return null;
  },
});

/** Lines Claude has not read yet, with a few before them for context. */
export const takeUnread = internalQuery({
  args: { recording },
  handler: async (ctx, args) => {
    const reading = await ctx.db
      .query("readings")
      .withIndex("by_recording", (q) => q.eq("recording", args.recording))
      .unique();
    if (!reading) return [];
    const lines = await ctx.db
      .query("lines")
      .withIndex("by_recording_and_order", (q) => q.eq("recording", args.recording).gt("order", reading.readThrough - CONTEXT))
      .take(AT_ONCE);
    return lines.map((line) => ({ ...line, fresh: line.order > reading.readThrough }));
  },
});

const found = v.object({ line: v.id("lines"), sentence: v.string(), topic: v.string() });

export const saveMarks = internalMutation({
  args: { recording, readThrough: v.number(), statements: v.array(found), names: v.array(v.object({ label: v.string(), name: v.string() })) },
  handler: async (ctx, args) => {
    const row = await ctx.db.get("recordings", args.recording);
    const reading = await ctx.db
      .query("readings")
      .withIndex("by_recording", (q) => q.eq("recording", args.recording))
      .unique();
    if (!row || !reading) return;
    for (const statement of args.statements) {
      const line = await ctx.db.get("lines", statement.line);
      if (line?.recording !== row._id || line.label === NOBODY) continue;
      const sentence = findSentence(line.text, statement.sentence);
      if (sentence) await ctx.db.insert("statements", { recording: row._id, line: statement.line, sentence, topic: statement.topic });
    }
    const suggested = new Map(args.names.map(({ label, name }) => [label, name.trim().slice(0, 80)]));
    const speakers = row.speakers.map((speaker) =>
      speaker.name || !suggested.get(speaker.label) ? speaker : { ...speaker, suggested: suggested.get(speaker.label) },
    );
    if (args.names.length) await ctx.db.patch("recordings", row._id, { speakers });

    const next = await ctx.db
      .query("lines")
      .withIndex("by_recording_and_order", (q) => q.eq("recording", row._id).gt("order", args.readThrough))
      .first();
    await ctx.db.patch("readings", reading._id, { readThrough: args.readThrough, scheduled: next !== null });
    if (next) await ctx.scheduler.runAfter(READ_EVERY, internal.listening.marking.markRecording, { recording: row._id });
  },
});
