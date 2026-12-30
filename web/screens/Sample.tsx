import { useState } from "react";
import type { Id } from "../../convex/_generated/dataModel";
import { SAMPLE_CHECKS, SAMPLE_INTERVIEW, SAMPLE_PEOPLE } from "../../core/sample";
import type { Recording } from "../parts/recording";
import { Interview, type Ready } from "./Listen";

const TODAY = Date.now();
const { title, show, speakers, lines } = SAMPLE_INTERVIEW;

/** Nothing here is stored on the server, so a row is known by its place in the sample. */
const lineAt = (order: number) => `line${order}` as Id<"lines">;
const CHECKS = SAMPLE_CHECKS.map(({ sentence, mentions }, place) => ({
  _id: `answer${place}` as Id<"checks">,
  statement: `sentence${place}` as Id<"statements">,
  line: lineAt(lines.findIndex(([, , text]) => text.includes(sentence))),
  sentence,
  mentions,
}));
const FIRST = CHECKS[0]!.statement;
const ANSWERS: Ready["answers"] = Object.fromEntries(CHECKS.map(({ _id, mentions }) => [_id, mentions]));

/** The sample with its answers ready. It comes with the page and asks no service, so the link works in every browser. */
export function Sample() {
  const [asked, setAsked] = useState<string[]>(() => [location.hash.slice(1) || FIRST]);
  const row: Recording = {
    _id: "sample" as Id<"recordings">,
    title: `${title}, ${show}`,
    source: "sample",
    startedAt: TODAY,
    saidAt: TODAY,
    finished: true,
    speakers,
    lines: lines.map(([seconds, label, text], order) => ({ _id: lineAt(order), label, seconds, text })),
    statements: CHECKS.map(({ statement, line, sentence }) => ({ _id: statement, line, sentence, fits: undefined, voice: undefined })),
    checks: CHECKS.filter(({ statement }) => asked.includes(statement)).map(({ _id, line, sentence }) => ({
      _id,
      line,
      name: SAMPLE_PEOPLE[0]!.name,
      sentence,
      saidAt: TODAY,
      stage: "done",
      failure: undefined,
    })),
  };
  return <Interview row={row} ready={{ first: FIRST, answers: ANSWERS, check: ({ statement }) => statement && setAsked([...asked, statement._id]) }} />;
}
