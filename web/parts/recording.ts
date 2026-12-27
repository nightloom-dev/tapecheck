import type { FunctionReturnType } from "convex/server";
import type { api } from "../../convex/_generated/api";
import { NOBODY } from "../../core/turns";

export type Recording = FunctionReturnType<typeof api.listening.recordings.open>;
export type Line = Recording["lines"][number];
/** What was picked to check: a marked sentence, or a whole line. */
export type Picked = { line: Line; statement?: Recording["statements"][number] };

export const nameOf = (row: Recording, label: string) => row.speakers.find((speaker) => speaker.label === label)?.name;
export const voice = (row: Recording, label: string) => nameOf(row, label) ?? (label === NOBODY ? "Unclear" : `Voice ${label}`);

/** The words may belong to another voice than the one they were heard from, so the visitor is asked before the search. */
export const isUnsure = ({ line, statement }: Picked) => line.label === NOBODY || !!statement?.fits;

const plain = (text: string) => text.replace(/\s+/g, " ").trim();
/** The newest check of the picked words. After a new name or a new day the old answer is about something else. */
export const checkOf = (row: Recording, { line, statement }: Picked) =>
  row.checks.findLast(
    (check) =>
      check.line === line._id && check.saidAt === row.saidAt && check.name === nameOf(row, line.label) && check.sentence === plain(statement?.sentence ?? line.text.slice(0, 600)),
  );
