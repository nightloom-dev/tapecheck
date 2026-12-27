import type { FunctionReturnType } from "convex/server";
import type { api } from "../../convex/_generated/api";
import { NOBODY } from "../../core/turns";

export type Recording = FunctionReturnType<typeof api.listening.recordings.open>;
export type Line = Recording["lines"][number];
/** What was picked to check: a marked sentence, or a whole line. */
export type Picked = { line: Line; statement?: Recording["statements"][number] };

export const voice = (row: Recording, label: string) => row.speakers.find((speaker) => speaker.label === label)?.name ?? (label === NOBODY ? "Unclear" : `Voice ${label}`);

const plain = (text: string) => text.replace(/\s+/g, " ").trim();
/** The newest check of the picked words. */
export const checkOf = (row: Recording, { line, statement }: Picked) =>
  row.checks.findLast((check) => check.line === line._id && check.sentence === plain(statement?.sentence ?? line.text.slice(0, 600)));
