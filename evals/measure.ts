/** Asks the real Claude about the invented cases and prints what came back: npm run measure. Costs about half a dollar. */
import { expect, test } from "vitest";
import { chooseEarlier } from "../convex/reading/earlier";
import { markStatements } from "../convex/reading/statements";
import { findSentence, isSpokenBy, quoteFrom } from "../core/quotes";
import { type Case, CASES, HARD, HEARD, type Kind } from "./cases";

const ROUNDS = 2;
const AT_ONCE = 8;

async function each<Item, Result>(items: Item[], work: (item: Item) => Promise<Result>): Promise<Result[]> {
  const results: Result[] = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (let index = next++; index < items.length; index = next++) results[index] = await work(items[index]!);
    }),
  );
  return results;
}
const rounds = <Item>(items: readonly Item[]) => Array.from({ length: ROUNDS }, () => items).flat();
const share = (hits: boolean[]) => `${hits.filter(Boolean).length} of ${hits.length}`;

/** As in a real check: the four tapes of a case among 30 others of the same person, about other subjects. */
const CROWDED = CASES.map(({ person, today, tapes }, index): Case => {
  const others = CASES.filter((one) => one.person !== person).flatMap((one) =>
    one.tapes.map(({ lines }) => ({ kind: "other subject" as const, lines: lines.map(([speaker, text]): [string, string] => [speaker === one.person ? person : speaker, text]) })),
  );
  const crowd = others.filter((_, place) => (place + index) % 3 !== 0).slice(0, 30);
  return { person, today, tapes: [...crowd.slice(0, 7), ...tapes.slice(0, 2), ...crowd.slice(7, 20), ...tapes.slice(2), ...crowd.slice(20)] };
});

test.each([["clear", CASES], ["hard", HARD], ["crowded", CROWDED]] as const)("earlier words, %s cases", { timeout: 240_000 }, async (level, cases) => {
  const note = (what: string, result: unknown) => console.log(`${level}: ${what}: ${result}`);
  const seen = await each(rounds(cases), async ({ person, today, tapes }) => {
    const excerpts = tapes.map(({ lines }, index) => ({
      publishedAt: Date.UTC(2016, index * 3, 1),
      lines: lines.map(([speaker, text], line) => ({ speaker, text, host: speaker !== person, theirs: isSpokenBy(speaker, person), seconds: line * 8 })),
    }));
    const { mentions, main } = await chooseEarlier(person, today, excerpts);
    const quoted = mentions.map(({ excerpt, first, last }) => ({ excerpt, quote: quoteFrom(excerpts[excerpt]?.lines ?? [], first, last) }));
    const shown = new Set(quoted.flatMap(({ excerpt, quote }) => (quote ? [excerpt] : [])));
    tapes.forEach(({ kind }, index) => {
      const wanted = kind === "said" || kind === "differs";
      if (shown.has(index) !== wanted) note(wanted ? "missed" : "wrongly shown", `${person}, ${kind}`);
    });
    return { dropped: quoted.filter(({ quote }) => !quote).length, tapes: tapes.map(({ kind }, index) => ({ kind, shown: shown.has(index), main: main === index })) };
  });
  const all = seen.flatMap((one) => one.tapes);
  const real = (kind: Kind) => kind === "said" || kind === "differs";
  note("own earlier words found", share(all.filter((tape) => real(tape.kind)).map((tape) => tape.shown)));
  for (const kind of new Set(all.map((tape) => tape.kind))) {
    if (!real(kind)) note(`kept away, ${kind}`, share(all.filter((tape) => tape.kind === kind).map((tape) => !tape.shown)));
  }
  note("the one that differs opens first", share(all.filter((tape) => tape.kind === "differs").map((tape) => tape.main)));
  note("passages of another voice, dropped by code", seen.reduce((sum, one) => sum + one.dropped, 0));
  expect(all).toHaveLength(ROUNDS * cases.flatMap((one) => one.tapes).length);
});

test("sentences worth checking", { timeout: 240_000 }, async () => {
  const seen = await each(rounds(HEARD), async ({ lines, names }) => {
    const answer = await markStatements(lines.map(([label, text], line) => ({ line, label, text, fresh: true })));
    const marked = new Set(answer.statements.map(({ line }) => line));
    lines.forEach(([, text, check], line) => marked.has(line) !== !!check && console.log(`${check ? "not marked" : "marked for nothing"}: ${text}`));
    return {
      copied: answer.statements.map(({ line, sentence }) => !!findSentence(lines[line]?.[1] ?? "", sentence)),
      lines: lines.map(([, , check], line) => ({ check, marked: marked.has(line) })),
      voices: answer.statements.flatMap(({ line, voice }) => {
        const [label, text, check] = lines[line] ?? [];
        if (!label || !check) return [];
        const wrong = typeof check === "string";
        const right = voice === (wrong ? check : label);
        if (!right) console.log(`given to ${voice} instead of ${wrong ? check : label}: ${text}`);
        return [{ wrong, right }];
      }),
      names: JSON.stringify(Object.fromEntries(answer.names.map(({ label, name }) => [label, name]))) === JSON.stringify(names),
    };
  });
  const all = seen.flatMap((one) => one.lines);
  console.log("positions marked:", share(all.filter((line) => line.check).map((line) => line.marked)));
  console.log("other lines left alone:", share(all.filter((line) => !line.check).map((line) => !line.marked)));
  const voices = seen.flatMap((one) => one.voices);
  console.log("mixed-up voices noticed:", share(voices.filter((one) => one.wrong).map((one) => one.right)));
  console.log("right voices kept:", share(voices.filter((one) => !one.wrong).map((one) => one.right)));
  console.log("sentences copied exactly:", share(seen.flatMap((one) => one.copied)));
  console.log("names given to the right voice:", share(seen.map((one) => one.names)));
  expect(seen).toHaveLength(ROUNDS * HEARD.length);
});
