import { v } from "convex/values";
import { isSpokenBy, quoteFrom } from "../../core/quotes";
import { SAMPLE_EXCERPTS, SAMPLE_PEOPLE } from "../../core/sample";
import { internal } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import { type ActionCtx, internalAction } from "../_generated/server";
import { ArchiveRefused } from "../archive/firecrawl";
import { findExcerpts, findOriginal, findPeople, type Pay } from "../archive/particle";
import { chooseEarlier } from "../reading/earlier";
import { describeTopic } from "../reading/statements";

/** A handful to compare. More would replace listening to the episodes. */
const MOST_QUOTES = 6;

/** Steps answer with one word. Archive text goes into our own table and never into the workflow journal. */
const args = { check: v.id("checks") };

const payFor =
  (ctx: ActionCtx, check: Id<"checks">): Pay =>
  async (step, cost) => {
    await ctx.runMutation(internal.checks.records.pay, { check, step, cost });
  };

const readCheck = (ctx: ActionCtx, check: Id<"checks">): Promise<Doc<"checks">> => ctx.runQuery(internal.checks.records.read, { check });

/** A refusal will repeat itself, so it ends the check and is its reason. Everything else is thrown and the workflow tries
 *  again. Without credits the first screen has to know it too, and not only after the next look at the account. */
async function unlessRefused<Outcome>(ctx: ActionCtx, work: () => Promise<Outcome>): Promise<Outcome | "archive" | "credits"> {
  try {
    return await work();
  } catch (error) {
    if (!(error instanceof ArchiveRefused)) throw error;
    console.error(error.message);
    if (!error.noCredits) return "archive";
    await ctx.runMutation(internal.visitors.credits.saveAccount, { left: 0 });
    return "credits";
  }
}

export const findPerson = internalAction({
  args,
  handler: (ctx, { check }) =>
    unlessRefused(ctx, async () => {
      const { name, sample, rejected, person } = await readCheck(ctx, check);
      if (person) return "one";
      const known = sample
        ? SAMPLE_PEOPLE.filter((person) => isSpokenBy(person.name, name)).map((person) => ({ person, exact: true }))
        : await findPeople(check, name, payFor(ctx, check));
      const people = known.filter(({ person }) => !rejected?.includes(person.slug));
      const exact = people.filter((one) => one.exact);
      if (exact.length === 1) {
        await ctx.runMutation(internal.checks.records.setPerson, { check, person: exact[0]!.person });
        return "one";
      }
      const candidates = (exact.length ? exact : people).map(({ person }) => person);
      if (!candidates.length) return "nobody";
      await ctx.runMutation(internal.checks.records.askWhichPerson, { check, candidates });
      return "several";
    }),
});

export const searchTape = internalAction({
  args,
  handler: (ctx, { check }) =>
    unlessRefused(ctx, async () => {
      const row = await readCheck(ctx, check);
      const person = row.person!;
      const topic = row.topic ?? (await describeTopic(person.name, row.sentence));
      if (!row.topic) await ctx.runMutation(internal.checks.records.setTopic, { check, topic });
      const excerpts = row.sample ? SAMPLE_EXCERPTS : await findExcerpts(check, person, topic, row.saidAt, payFor(ctx, check));
      await ctx.runMutation(internal.checks.records.saveExcerpts, { check, excerpts });
      return excerpts.length ? "found" : "nothing";
    }),
});

export const readTape = internalAction({
  args,
  handler: async (ctx, { check }): Promise<"found" | "nothing"> => {
    const { person, sentence } = await readCheck(ctx, check);
    const excerpts = await ctx.runQuery(internal.checks.records.excerpts, { check });
    const { mentions, main } = await chooseEarlier(person!.name, sentence, excerpts);
    const quotes = mentions.flatMap(({ excerpt: number, first, last }) => {
      const excerpt = excerpts[number];
      const quote = excerpt && quoteFrom(excerpt.lines, first, last);
      return quote ? [{ excerpt, quote, main: number === main }] : [];
    });
    // One mark per episode on the time line, and always exactly one main quote.
    const wanted = quotes.find((one) => one.main) ?? quotes[0];
    const episodes = new Map(wanted && [[wanted.excerpt.episodeId, wanted]]);
    for (const one of quotes) if (episodes.size < MOST_QUOTES && !episodes.has(one.excerpt.episodeId)) episodes.set(one.excerpt.episodeId, one);
    await ctx.runMutation(internal.checks.records.keepQuotes, {
      check,
      quotes: [...episodes.values()].map(({ excerpt, quote }) => ({
        excerpt: excerpt._id,
        lines: quote.lines,
        quote: { first: quote.first, last: quote.last, main: excerpt === wanted!.excerpt },
      })),
    });
    return wanted ? "found" : "nothing";
  },
});

/** The archive links to its own page. The terms and good manners ask for the episode where it was published. Whatever goes
 *  wrong here, the quote keeps its link to the archive. */
export const linkOriginal = internalAction({
  args: { ...args, excerpt: v.id("excerpts"), episodeId: v.string() },
  handler: async (ctx, { check, excerpt, episodeId }) => {
    let original: string | null = null;
    await unlessRefused(ctx, async () => {
      original = await findOriginal(check, episodeId);
    }).catch((error: unknown) => console.error("No original:", error instanceof Error ? error.message : "unknown error"));
    await ctx.runMutation(internal.checks.records.setOriginal, { excerpt, original });
  },
});
