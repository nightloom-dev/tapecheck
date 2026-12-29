import { vWorkflowId } from "@convex-dev/workflow";
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const person = v.object({ slug: v.string(), name: v.string(), about: v.string() });

/** A speaker is known by the letter AssemblyAI gives until the visitor names them. */
export const speaker = v.object({
  label: v.string(),
  name: v.optional(v.string()),
  suggested: v.optional(v.string()),
  /** Who that is in the archive, once a check has found them. */
  person: v.optional(person),
});

export const line = v.object({ speaker: v.string(), host: v.boolean(), theirs: v.boolean(), seconds: v.number(), text: v.string() });

export const stage = v.union(
  v.literal("finding"),
  v.literal("asking"),
  v.literal("searching"),
  v.literal("reading"),
  v.literal("done"),
  v.literal("nothing"),
  v.literal("failed"),
);

export const failure = v.union(v.literal("person"), v.literal("archive"), v.literal("credits"), v.literal("reading"), v.literal("unanswered"));

export default defineSchema({
  recordings: defineTable({
    visitor: v.string(),
    title: v.string(),
    source: v.union(v.literal("tab"), v.literal("microphone"), v.literal("file"), v.literal("sample")),
    speakers: v.array(speaker),
    /** The day it was recorded, when that is not the day it was played here. */
    saidAt: v.optional(v.number()),
    finished: v.boolean(),
    expiresAt: v.number(),
  })
    .index("by_visitor", ["visitor"])
    .index("by_expiry", ["expiresAt"]),

  /** How far Claude has read a recording. Kept apart so that reading does not refresh the page. */
  readings: defineTable({
    recording: v.id("recordings"),
    readThrough: v.number(),
    /** Since when Claude has been asked to read. Empty when nobody is waiting for marks. */
    askedAt: v.optional(v.number()),
    /** A name for the visitor's network, for its share of the day's readings. */
    network: v.optional(v.string()),
  }).index("by_recording", ["recording"]),

  lines: defineTable({
    recording: v.id("recordings"),
    order: v.number(),
    label: v.string(),
    seconds: v.number(),
    text: v.string(),
  }).index("by_recording_and_order", ["recording", "order"]),

  /** Sentences that can be checked against what the same person said before. */
  statements: defineTable({
    recording: v.id("recordings"),
    line: v.id("lines"),
    sentence: v.string(),
    topic: v.string(),
    /** The voice these words fit better than the one they were heard from. The visitor decides. */
    fits: v.optional(v.string()),
    /** Whose words the visitor says they are. Only this sentence moves: the rest of its line may be somebody else's. */
    voice: v.optional(v.string()),
  }).index("by_recording", ["recording"]),

  checks: defineTable({
    visitor: v.string(),
    recording: v.optional(v.id("recordings")),
    line: v.optional(v.id("lines")),
    statement: v.optional(v.id("statements")),
    sample: v.boolean(),
    name: v.string(),
    sentence: v.string(),
    saidAt: v.number(),
    seconds: v.optional(v.number()),
    topic: v.optional(v.string()),
    stage,
    failure: v.optional(failure),
    person: v.optional(person),
    candidates: v.optional(v.array(person)),
    /** People with this name the visitor did not mean. */
    rejected: v.optional(v.array(v.string())),
    excerptsRead: v.optional(v.number()),
    /** Credits by step, so a repeated step is counted once. */
    costs: v.record(v.string(), v.number()),
    creditDay: v.string(),
    /** A name for the visitor's network, for its share of the day's credits. */
    network: v.optional(v.string()),
    workflow: v.optional(vWorkflowId),
    expiresAt: v.number(),
  })
    .index("by_visitor", ["visitor"])
    .index("by_recording", ["recording"])
    .index("by_expiry", ["expiresAt"]),

  /** What the archive returned for one check. After reading, only the shown lines stay. */
  excerpts: defineTable({
    check: v.id("checks"),
    episodeId: v.string(),
    show: v.string(),
    episode: v.string(),
    hosts: v.array(v.string()),
    publishedAt: v.number(),
    /** The archive's page at this moment, and the episode where it was published. That is looked up when somebody asks for
     *  it, and is null when it was not found. */
    link: v.string(),
    original: v.optional(v.union(v.string(), v.null())),
    lines: v.array(line),
    /** Which of the lines are the quote, and whether this is the one put next to today's words. */
    quote: v.optional(v.object({ first: v.number(), last: v.number(), main: v.boolean() })),
  }).index("by_check", ["check"]),

  /** Archive credits per UTC day. */
  creditDays: defineTable({ day: v.string(), spent: v.number(), reserved: v.number() }).index("by_day", ["day"]),

  /** One row: the credits left on the archive account, and when it is filled up again. */
  account: defineTable({ left: v.number(), renewsAt: v.optional(v.number()) }),
});
