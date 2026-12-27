import { v } from "convex/values";
import { internal } from "../_generated/api";
import type { Doc } from "../_generated/dataModel";
import { internalAction } from "../_generated/server";
import { markStatements } from "../reading/statements";

/** Marks sentences in the lines that arrived since the last time. When Claude fails, these lines stay unmarked and
 *  listening goes on: every line can be checked by hand. */
export const markRecording = internalAction({
  args: { recording: v.id("recordings") },
  handler: async (ctx, { recording }): Promise<void> => {
    const lines: (Doc<"lines"> & { fresh: boolean })[] = await ctx.runQuery(internal.listening.lines.takeUnread, { recording });
    const last = lines.at(-1);
    if (!last) return;
    const marks = await markStatements(lines.map(({ label, text, fresh }, line) => ({ line, label, text, fresh }))).catch((error: unknown) => {
      console.error("Marking failed:", error instanceof Error ? error.message : "unknown error");
      return { statements: [], names: [] };
    });
    await ctx.runMutation(internal.listening.lines.saveMarks, {
      recording,
      readThrough: last.order,
      statements: marks.statements.flatMap(({ line: number, ...mark }) => {
        const line = lines[number];
        return line?.fresh ? [{ line: line._id, heard: line.label, ...mark }] : [];
      }),
      names: marks.names,
    });
  },
});
