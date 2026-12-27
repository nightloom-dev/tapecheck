import { z } from "zod";
import type { Line } from "../../core/quotes";
import { askClaude } from "./claude";

const chosen = z.object({
  mentions: z.array(z.object({ excerpt: z.number().int(), first: z.number().int(), last: z.number().int() })),
  main: z.number().int().nullable(),
});

type Tape = { publishedAt: number; lines: Line[] };

/** Points at the lines where the person spoke about the same subject. The words themselves are copied by core/quotes. */
export const chooseEarlier = (person: string, sentence: string, tapes: Tape[]) =>
  askClaude({
    instructions: `You read excerpts of machine transcripts from podcasts. A listener has just heard ${JSON.stringify(person)} say the \
sentence in "today" and wants to see what the same person said about the same subject earlier.

"mentions": for each excerpt where this person speaks in their own voice about the subject of the sentence, give the \
excerpt number and the numbers of the first and last line of the most telling passage: neighbouring lines, all spoken by this \
person. Usually one line is enough. Start with the line that is about the subject, and add a second or third only when the \
passage cannot be understood without it. Leave out excerpts about another subject, and passages where the person quotes \
someone else, jokes, or describes a hypothetical. At most 6 mentions, the most telling first. \
An empty list is a good answer when nothing fits.

"main": the excerpt number, from your mentions, that a listener would most want to see next to today's sentence: the one \
that differs most from it in position. When none differs, choose the clearest one. Use null when there are no mentions.`,
    material: {
      person,
      today: sentence,
      excerpts: tapes.map((tape, excerpt) => ({
        excerpt,
        date: new Date(tape.publishedAt).toISOString().slice(0, 10),
        lines: tape.lines.map((line, number) => ({ line: number, speaker: line.speaker, text: line.text })),
      })),
    },
    answer: chosen,
    effort: "medium",
  });
