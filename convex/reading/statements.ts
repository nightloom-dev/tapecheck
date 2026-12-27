import { z } from "zod";
import { askClaude } from "./claude";

const TOPIC = `"topic" is a search phrase of 4 to 12 words for finding earlier talk about the same subject. Name the subject \
and its usual words, not the position taken. For "Ads in our app are fine" write "putting ads in the app, advertising as \
a business model".`;

const marked = z.object({
  statements: z.array(z.object({ line: z.number().int(), sentence: z.string(), topic: z.string(), voice: z.string() })),
  names: z.array(z.object({ label: z.string(), name: z.string() })),
});

export type HeardLine = { line: number; label: string; text: string; fresh: boolean };

/** Finds sentences a listener could compare with what the same speaker said before. */
export const markStatements = (lines: HeardLine[]) =>
  askClaude({
    instructions: `You read the live machine transcript of an interview and mark sentences worth checking against the speaker's own past words.

Mark a sentence when the speaker states a position, a promise, a prediction, a personal habit or a judgement about a subject \
they have probably discussed in public before. Leave out questions, small talk, stories, plain facts about the day, and \
sentences that make no sense on their own. When several sentences of a \
turn make one point, mark only the one that names its subject. Most lines contain nothing to mark. Mark at most 3 sentences, only in lines where \
"fresh" is true; the other lines are context.

"sentence" is copied from the line letter by letter, one sentence, without changes.
${TOPIC}
"voice" is the label of the person who says the sentence. Labels come from software that sometimes gives a turn to the wrong \
voice, and "?" means that it could not tell. Judge by the talk around it: who asks, who answers, whose work or life it is \
about. Keep the label of the line unless the talk clearly shows that it is wrong.

"names" lists speakers whose full name is said in these lines, for example in an introduction: the label of the person who \
has that name, not of the person who says it. Leave it empty when you are not sure.`,
    material: { lines },
    answer: marked,
    effort: "low",
  });

/** Turns a typed sentence into a search phrase. */
export const describeTopic = async (person: string, sentence: string) =>
  (
    await askClaude({
      instructions: `A listener wants to find what a person said earlier about the subject of a sentence.\n${TOPIC}`,
      material: { person, sentence },
      answer: z.object({ topic: z.string() }),
      effort: "low",
    })
  ).topic;
