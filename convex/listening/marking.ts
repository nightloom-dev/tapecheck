import { ActionCache } from "@convex-dev/action-cache";
import { v } from "convex/values";
import { SAMPLE_INTERVIEW } from "../../core/sample";
import { components, internal } from "../_generated/api";
import type { Doc } from "../_generated/dataModel";
import { type ActionCtx, internalAction } from "../_generated/server";
import { type HeardLine, markStatements } from "../reading/statements";

type Marks = Awaited<ReturnType<typeof markStatements>>;
type Unread = Doc<"lines"> & { fresh: boolean };

/** Without marks listening goes on: every line can be checked by hand. */
const unmarked = (error: unknown): Marks => {
  console.error("Marking failed:", error instanceof Error ? error.message : "unknown error");
  return { statements: [], names: [] };
};

/** Marks sentences in the lines that arrived since the last time. */
export const markRecording = internalAction({
  args: { recording: v.id("recordings"), sample: v.boolean() },
  handler: async (ctx, { recording, sample }): Promise<void> => {
    const lines: Unread[] = await ctx.runQuery(internal.listening.lines.takeUnread, { recording });
    const last = lines.at(-1);
    if (!last) return;
    const marks = sample ? await markSample(ctx, lines) : await markStatements(lines.map(({ label, text, fresh }, line) => ({ line, label, text, fresh }))).catch(unmarked);
    await ctx.runMutation(internal.listening.lines.saveMarks, {
      recording,
      last: last._id,
      statements: marks.statements.flatMap(({ line: number, ...mark }) => {
        const line = lines[number];
        return line?.fresh ? [{ line: line._id, heard: line.label, ...mark }] : [];
      }),
      names: marks.names,
    });
  },
});

/** The sample's words never change, so Claude reads them once and every visitor gets those marks. Only invented words may be
 *  kept like this: what the archive or a visitor's interview holds is read for that visitor alone. */
const sampleMarks = new ActionCache(components.actionCache, { action: internal.listening.marking.readSample });

export const readSample = internalAction({
  args: { lines: v.array(v.object({ line: v.number(), label: v.string(), text: v.string(), fresh: v.boolean() })) },
  handler: (_, { lines }): Promise<Marks> => markStatements(lines),
});

/** One reading marks at most 3 sentences, so the sample is read in two halves. They are the same however many of its lines
 *  have been said by now. */
async function markSample(ctx: ActionCtx, lines: Unread[]): Promise<Marks> {
  const half = SAMPLE_INTERVIEW.lines.length / 2;
  const heard = (from: number): HeardLine[] =>
    SAMPLE_INTERVIEW.lines.slice(0, from + half).map(([, label, text], line) => ({ line, label, text, fresh: line >= from }));
  const wanted = [0, half].filter((from) => lines.some(({ order, fresh }) => fresh && order >= from && order < from + half));
  const marks = await Promise.all(wanted.map((from) => sampleMarks.fetch(ctx, { lines: heard(from) }).catch(unmarked)));
  const statements = marks.flatMap((half) => half.statements.map((mark) => ({ ...mark, line: lines.findIndex(({ order }) => order === mark.line) })));
  return { statements, names: [] };
}
