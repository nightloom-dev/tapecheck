import type { FunctionReturnType } from "convex/server";
import type { api } from "../../convex/_generated/api";
import { NOBODY } from "../../core/turns";

export type Recording = FunctionReturnType<typeof api.listening.recordings.open>;
export type Line = Recording["lines"][number];
/** What was picked to check: a marked sentence, or a whole line. */
export type Picked = { line: Line; statement?: Recording["statements"][number] };

export const nameOf = (row: Recording, label: string) => row.speakers.find((speaker) => speaker.label === label)?.name;
export const voice = (row: Recording, label: string) => nameOf(row, label) ?? (label === NOBODY ? "Unclear" : `Voice ${label}`);

/** The first name in the narrow column of the interview, unless two people there share it. */
export const shortVoice = (row: Recording, label: string) => {
  const whole = voice(row, label);
  if (!nameOf(row, label)) return whole;
  const first = whole.split(" ")[0]!;
  return row.speakers.some((other) => other.label !== label && other.name?.startsWith(`${first} `)) ? whole : first;
};

/** Whose words were picked. What the visitor said about a sentence counts more than what was heard. */
export const labelOf = ({ line, statement }: Picked) => statement?.voice ?? line.label;

/** The words may belong to another voice than the one they were heard from, so the visitor is asked before the search. */
export const isUnsure = (picked: Picked) => {
  const label = labelOf(picked);
  return label === NOBODY || (picked.statement?.fits ?? label) !== label;
};

const plain = (text: string) => text.replace(/\s+/g, " ").trim();
/** The newest check of the picked words. After a new name or a new day the old answer is about something else. */
export const checkOf = (row: Recording, picked: Picked) => {
  const { line, statement } = picked;
  const name = nameOf(row, labelOf(picked));
  const sentence = plain(statement?.sentence ?? line.text.slice(0, 600));
  return row.checks.findLast((check) => check.line === line._id && check.saidAt === row.saidAt && check.name === name && check.sentence === sentence);
};

/** The marked sentence to check next: the one after the picked one, or the first nobody checked yet. While people are still
 *  talking it is the one just said. */
export function nextOf(row: Recording, picked: Picked | null, live: boolean): Picked | undefined {
  const left = row.lines.flatMap((line) => row.statements.filter((statement) => statement.line === line._id).map((statement): Picked => ({ line, statement }))).filter((one) => !checkOf(row, one));
  if (!picked) return live ? left.at(-1) : left[0];
  const others = left.filter((one) => one.statement?._id !== picked.statement?._id);
  return others.find((one) => one.line.seconds >= picked.line.seconds) ?? others[0];
}
