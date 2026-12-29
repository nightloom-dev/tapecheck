import { ConvexError, v } from "convex/values";
import { HOUR, KEPT_FOR } from "../../core/dates";
import { SAMPLE_INTERVIEW } from "../../core/sample";
import { internal } from "../_generated/api";
import { mutation, query } from "../_generated/server";
import { own, requireDay, requireVisitor, visitorKey } from "../visitors/access";
import { networkNow, takeTurn } from "../visitors/limits";
import { MOST_LINES } from "./lines";

const recording = v.id("recordings");

export const start = mutation({
  args: { visitorKey, title: v.string(), source: v.union(v.literal("tab"), v.literal("microphone"), v.literal("file")) },
  returns: recording,
  handler: async (ctx, args) => {
    const visitor = requireVisitor(args.visitorKey);
    await takeTurn(ctx, "recording", visitor);
    const id = await ctx.db.insert("recordings", {
      visitor,
      title: args.title.trim().slice(0, 120),
      source: args.source,
      speakers: [],
      finished: false,
      expiresAt: Date.now() + KEPT_FOR,
    });
    await ctx.db.insert("readings", { recording: id, readThrough: -1, network: await networkNow(ctx) });
    return id;
  },
});

/** The invented interview. Its words are ready and arrive one by one, everything after that is done as for a real recording.
 *  A visitor has one sample at a time. Asking for it again plays it from the start, unless it is still playing. */
export const startSample = mutation({
  args: { visitorKey },
  returns: recording,
  handler: async (ctx, args) => {
    const visitor = requireVisitor(args.visitorKey);
    const recent = await ctx.db
      .query("recordings")
      .withIndex("by_visitor", (q) => q.eq("visitor", visitor))
      .order("desc")
      .take(20);
    const open = recent.find((row) => row.source === "sample" && row.expiresAt > Date.now() + HOUR);
    if (open && !open.finished) return open._id;
    await takeTurn(ctx, "sampleCheck", visitor);
    const { title, show, speakers } = SAMPLE_INTERVIEW;
    if (open) {
      await ctx.runMutation(internal.crons.emptySample, { recording: open._id });
      await ctx.db.patch("recordings", open._id, { finished: false });
    }
    const id =
      open?._id ??
      (await ctx.db.insert("recordings", {
        visitor,
        title: `${title}, ${show}`,
        source: "sample",
        speakers: speakers.map((speaker) => ({ ...speaker })),
        finished: false,
        expiresAt: Date.now() + KEPT_FOR,
      }));
    await ctx.db.insert("readings", { recording: id, readThrough: -1 });
    await ctx.scheduler.runAfter(0, internal.listening.lines.replay, { recording: id, order: 0 });
    return id;
  },
});

export const nameSpeaker = mutation({
  args: { visitorKey, recording, label: v.string(), name: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const row = own(await ctx.db.get("recordings", args.recording), requireVisitor(args.visitorKey));
    const name = args.name.replace(/\s+/g, " ").trim();
    if (name.length < 3 || name.length > 80) throw new ConvexError({ kind: "input", field: "name" });
    const speakers = row.speakers.map((speaker) => (speaker.label === args.label && speaker.name !== name ? { ...speaker, name, person: undefined } : speaker));
    await ctx.db.patch("recordings", row._id, { speakers });
    return null;
  },
});

/** An older interview has its own day, and "earlier" is counted from it. */
export const setDate = mutation({
  args: { visitorKey, recording, saidAt: v.number() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const row = own(await ctx.db.get("recordings", args.recording), requireVisitor(args.visitorKey));
    if (row.source !== "sample") await ctx.db.patch("recordings", row._id, { saidAt: requireDay(args.saidAt) });
    return null;
  },
});

export const finish = mutation({
  args: { visitorKey, recording },
  returns: v.null(),
  handler: async (ctx, args) => {
    const row = own(await ctx.db.get("recordings", args.recording), requireVisitor(args.visitorKey));
    if (!row.finished) await ctx.db.patch("recordings", row._id, { finished: true });
    return null;
  },
});

/** Everything the listening screen shows. New lines and marks arrive by themselves, because Convex reruns the query. */
export const open = query({
  args: { visitorKey, recording },
  handler: async (ctx, args) => {
    const row = own(await ctx.db.get("recordings", args.recording), requireVisitor(args.visitorKey));
    const lines = await ctx.db
      .query("lines")
      .withIndex("by_recording_and_order", (q) => q.eq("recording", row._id))
      .take(MOST_LINES);
    const statements = await ctx.db
      .query("statements")
      .withIndex("by_recording", (q) => q.eq("recording", row._id))
      .take(MOST_LINES);
    const checks = await ctx.db
      .query("checks")
      .withIndex("by_recording", (q) => q.eq("recording", row._id))
      .take(50);
    return {
      _id: row._id,
      title: row.title,
      source: row.source,
      startedAt: row._creationTime,
      saidAt: row.saidAt ?? row._creationTime,
      finished: row.finished,
      speakers: row.speakers,
      lines: lines.map(({ _id, label, seconds, text }) => ({ _id, label, seconds, text })),
      statements: statements.map(({ _id, line, sentence, fits, voice }) => ({ _id, line, sentence, fits, voice })),
      checks: checks.map(({ _id, line, name, sentence, saidAt, stage, failure }) => ({ _id, line, name, sentence, saidAt, stage, failure })),
    };
  },
});

export const mine = query({
  args: { visitorKey },
  handler: async (ctx, args) => {
    const rows = await ctx.db
      .query("recordings")
      .withIndex("by_visitor", (q) => q.eq("visitor", requireVisitor(args.visitorKey)))
      .order("desc")
      .take(10);
    return Promise.all(
      rows.map(async ({ _id, _creationTime, title, source, finished }) => {
        const checks = await ctx.db
          .query("checks")
          .withIndex("by_recording", (q) => q.eq("recording", _id))
          .take(50);
        return { _id, startedAt: _creationTime, title, source, finished, checks: checks.length };
      }),
    );
  },
});
