/// <reference types="vite/client" />
import actionCache from "@convex-dev/action-cache/test";
import rateLimiter from "@convex-dev/rate-limiter/test";
import workflow from "@convex-dev/workflow/test";
import { convexTest, type TestConvex } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { MOST_A_CHECK_COSTS } from "../core/credits";
import { DAY, HOUR } from "../core/dates";
import { api, internal } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import schema from "../convex/schema";
import { mayRead } from "../convex/visitors/limits";
import { standIn } from "./standins";

const modules = import.meta.glob("../convex/**/*.ts");
const ANNA = "a".repeat(64);
const BEN = "b".repeat(64);
const SENTENCE = "Everybody should pay for the tram.";

type Call = { tool: string; options: Record<string, unknown>; id: string };
let t: TestConvex<typeof schema>;
let calls: Call[];
/** Lets a test break a service: return a status to answer with it instead. */
let breaks: (path: string, call: Call | null, body: string) => number | null;

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse("2026-12-27T12:00:00Z") });
  vi.stubEnv("DAILY_CREDIT_LIMIT", "100");
  for (const key of ["ANTHROPIC_API_KEY", "FIRECRAWL_API_KEY", "ASSEMBLYAI_API_KEY"]) vi.stubEnv(key, "test");
  calls = [];
  breaks = () => null;
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input);
    const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, never>;
    const asked = body.alexandria as { capability: string; options: Record<string, unknown> } | undefined;
    const call = asked ? { tool: asked.capability, options: asked.options, id: new Headers(init?.headers).get("x-request-id")! } : null;
    if (call) calls.push(call);
    const status = breaks(url.pathname, call, String(init?.body));
    return status ? Response.json({ error: "broken" }, { status }) : Response.json(standIn(url.pathname, body));
  });
  t = convexTest({ schema, modules, transactionLimits: true });
  workflow.register(t);
  rateLimiter.register(t);
  actionCache.register(t);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const settle = () => t.finishAllScheduledFunctions(vi.runAllTimers);
const ask = (name = "Alex Rowe", visitorKey = ANNA) => t.mutation(api.checks.checks.checkSentence, { visitorKey, name, sentence: SENTENCE });
const open = (check: Id<"checks">, visitorKey = ANNA) => t.query(api.checks.checks.open, { visitorKey, check });
const credits = () => t.run((ctx) => ctx.db.query("creditDays").first());
const budget = (visitorKey = ANNA) => t.query(api.checks.checks.budget, { visitorKey });
const askOriginal = (check: Id<"checks">, visitorKey = ANNA) => t.mutation(api.checks.checks.askOriginal, { visitorKey, check });
/** The one the answer opens with. */
const mainOf = async (check: Id<"checks">) => (await open(check)).quotes.find((quote) => quote.quote.main)!;

describe("a check", () => {
  test("goes from a name and a sentence to earlier words with their source", async () => {
    const check = await ask();
    await settle();
    const { stage, quotes, person } = await open(check);
    expect({ stage, person: person?.slug }).toEqual({ stage: "done", person: "alex-rowe" });
    expect(quotes.map((quote) => quote.lines[quote.quote.first]!.text)).toEqual(["Trams should be free for everyone.", "A small fare is fair."]);
    expect(await mainOf(check)).toMatchObject({ show: "Night Line", hosts: ["Host Person"], link: "https://archive.test/fares-2022?at=60" });
    expect(await credits()).toMatchObject({ spent: 20, reserved: 0 });
  });

  test("looks up the original only when it is asked for, and pays for it once", async () => {
    const check = await ask();
    await settle();
    expect(await mainOf(check)).not.toHaveProperty("original");
    await expect(askOriginal(check, BEN)).rejects.toThrow();
    await askOriginal(check);
    await askOriginal(check);
    await settle();
    expect(await mainOf(check)).toMatchObject({ original: "https://shows.test/night-line/fares.mp3" });
    expect(calls.filter((call) => call.tool === "podcasts/episode")).toHaveLength(1);
    expect(await credits()).toMatchObject({ spent: 25, reserved: 0 });
  });

  test("looks inside the show when the person search finds nothing", async () => {
    const check = await ask("Kim Vale");
    await settle();
    expect((await open(check)).stage).toBe("done");
    expect(calls.map((call) => call.tool)).toEqual(["entities/search", "podcasts/episodes/search", "podcasts/episodes/list", "podcasts/episodes/search"]);
    expect(await credits()).toMatchObject({ spent: MOST_A_CHECK_COSTS, reserved: 0 });
  });

  test("asks which person is meant and goes on after the choice", async () => {
    const check = await ask("Sam Lee");
    await vi.advanceTimersByTimeAsync(5_000);
    await t.finishInProgressScheduledFunctions();
    const asking = await open(check);
    expect(asking).toMatchObject({ stage: "asking", quotes: [] });
    await t.mutation(api.checks.checks.choosePerson, { visitorKey: ANNA, check, slug: "sam-lee-2" });
    await settle();
    expect(await open(check)).toMatchObject({ stage: "done", person: { slug: "sam-lee-2" } });
  });

  test("gives up and returns the credits when nobody chooses", async () => {
    const check = await ask("Sam Lee");
    await settle();
    expect(await open(check)).toMatchObject({ stage: "failed", failure: "unanswered" });
    expect(await credits()).toMatchObject({ spent: 5, reserved: 0 });
  });

  test("asks again without a namesake the visitor did not mean", async () => {
    const first = await ask("Sam Lee");
    await vi.advanceTimersByTimeAsync(5_000);
    await t.finishInProgressScheduledFunctions();
    await t.mutation(api.checks.checks.choosePerson, { visitorKey: ANNA, check: first, slug: "sam-lee" });
    await settle();
    const another = (check: Id<"checks">, visitorKey = ANNA) => t.mutation(api.checks.checks.anotherPerson, { visitorKey, check });
    await expect(another(first, BEN)).rejects.toThrow();
    vi.setSystemTime(Date.now() + DAY / 2); // New credits.
    const second = await another(first);
    await settle();
    expect(await open(second)).toMatchObject({ stage: "done", person: { slug: "sam-lee-2" }, sentence: SENTENCE });
    const third = await another(second);
    await settle();
    expect(await open(third)).toMatchObject({ stage: "failed", failure: "person" });
    expect(await another(third)).toBe(third);
  });

  test("says so when the archive does not know the name", async () => {
    const check = await ask("Nobody Atall");
    await settle();
    expect(await open(check)).toMatchObject({ stage: "failed", failure: "person" });
  });

  test("repeats a broken step with the same request id, so the archive charges once", async () => {
    let failures = 1;
    breaks = (_, call) => (call?.tool === "podcasts/episodes/search" && failures-- > 0 ? 503 : null);
    const check = await ask();
    await settle();
    expect((await open(check)).stage).toBe("done");
    const searches = calls.filter((call) => call.tool === "podcasts/episodes/search");
    expect(searches).toHaveLength(2);
    expect(searches[0]!.id).toBe(searches[1]!.id);
    expect(await credits()).toMatchObject({ spent: 20, reserved: 0 });
  });

  test("does not repeat a request the archive refused", async () => {
    breaks = (_, call) => (call ? 403 : null);
    const check = await ask();
    await settle();
    expect(calls).toHaveLength(1);
    expect(await open(check)).toMatchObject({ stage: "failed", failure: "archive" });
    expect(await credits()).toMatchObject({ spent: 0, reserved: 0 });
  });

  test("says that the credits are used up, also to the next visitor, until the account is filled up again", async () => {
    await t.action(internal.crons.askAccount, {});
    expect(await budget()).toEqual({ left: 2, back: Date.parse("2026-12-28T00:00:00Z") });
    breaks = (_, call) => (call ? 402 : null);
    const check = await ask();
    await settle();
    expect(await open(check)).toMatchObject({ stage: "failed", failure: "credits" });
    const back = Date.parse("2027-01-12T00:00:00Z");
    expect(await budget(BEN)).toEqual({ left: 0, back });
    await expect(ask("Alex Rowe", BEN)).rejects.toMatchObject({ data: { kind: "credits", back } });
    await t.action(internal.crons.askAccount, {});
    expect((await budget(BEN)).left).toBe(2);
  });

  test("keeps the quote when the link to the original cannot be found", async () => {
    breaks = (_, call) => (call?.tool === "podcasts/episode" ? 500 : null);
    const check = await ask();
    await settle();
    await askOriginal(check);
    await settle();
    expect((await open(check)).stage).toBe("done");
    expect(await mainOf(check)).toMatchObject({ original: null, link: "https://archive.test/fares-2022?at=60" });
  });

  test("ends when Claude keeps failing", async () => {
    breaks = (path) => (path === "/v1/messages" ? 400 : null);
    const check = await ask();
    await settle();
    expect((await open(check)).stage).toBe("failed");
    expect(await credits()).toMatchObject({ reserved: 0 });
  });
});

describe("limits", () => {
  test("many checks at once cannot pass the day's credits", async () => {
    const results = await Promise.allSettled(["1", "2", "3"].map((letter) => ask("Alex Rowe", letter.repeat(64))));
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(2);
    expect(await credits()).toMatchObject({ reserved: 2 * MOST_A_CHECK_COSTS });
    // The third only has to wait, because the two will give back what they do not need.
    await expect(ask("Alex Rowe", "4".repeat(64))).rejects.toMatchObject({ data: { kind: "busy" } });
    expect((await budget()).left).toBe(2);
    await settle();
    for (const letter of ["4", "5"]) {
      await ask("Alex Rowe", letter.repeat(64));
      await settle();
    }
    expect(await credits()).toMatchObject({ spent: 80, reserved: 0 });
    expect(await budget()).toEqual({ left: 0, back: Date.parse("2026-12-28T00:00:00Z") });
    await expect(ask("Alex Rowe", "5".repeat(64))).rejects.toMatchObject({ data: { kind: "credits" } });
  });

  test("one visitor has to wait after a few checks", async () => {
    vi.stubEnv("DAILY_CREDIT_LIMIT", "10000");
    for (let i = 0; i < 4; i++) await ask();
    await expect(ask()).rejects.toMatchObject({ data: { kind: "limit" } });
    await ask("Alex Rowe", BEN);
  });

  test("one network gets a share of the day, whatever its keys", async () => {
    vi.stubEnv("DAILY_CREDIT_LIMIT", "10000");
    const from = (ip: string, letter: string) =>
      t.withRequestMetadata({ ip }).mutation(api.checks.checks.checkSentence, { visitorKey: letter.repeat(64), name: "Alex Rowe", sentence: SENTENCE });
    await from("203.0.113.7", "1");
    await from("203.0.113.7", "2");
    await expect(from("203.0.113.7", "3")).rejects.toMatchObject({ data: { kind: "limit" } });
    await from("198.51.100.1", "4");
    await settle();
    // Two usual checks leave enough for a third one, and no more than that.
    const third = await from("203.0.113.7", "5");
    await settle();
    expect((await open(third, "5".repeat(64))).stage).toBe("done");
    await expect(from("203.0.113.7", "6")).rejects.toMatchObject({ data: { kind: "limit" } });
  });

  test("a visitor sees how many checks are left for them", async () => {
    vi.stubEnv("DAILY_CREDIT_LIMIT", "10000");
    const left = async () => (await budget()).left;
    expect(await left()).toBe(2);
    await ask();
    expect(await left()).toBe(1);
    await settle();
    for (const now of [1, 1, 0]) {
      expect(await left()).toBe(now);
      await ask();
      await settle();
    }
    expect((await budget(BEN)).left).toBe(2);
  });

  test("one network with ever new keys leaves the sample to the others", async () => {
    const open = (ip: string, visitor: number) =>
      t.withRequestMetadata({ ip }).mutation(api.listening.recordings.startSample, { visitorKey: visitor.toString(16).padStart(64, "0") });
    for (let visitor = 0; visitor < 80; visitor++) await open("203.0.113.7", visitor);
    await expect(open("203.0.113.7", 80)).rejects.toMatchObject({ data: { kind: "limit" } });
    await open("198.51.100.1", 81);
  });
});

describe("Claude's readings", () => {
  test("one network cannot use up what is there for everyone", async () => {
    const read = (network: string, times: number) =>
      t.run(async (ctx) => {
        const recording = await ctx.db.insert("recordings", { visitor: BEN, title: "", source: "tab", speakers: [], finished: false, expiresAt: Date.now() + DAY });
        const id = await ctx.db.insert("readings", { recording, readThrough: -1, network });
        const reading = (await ctx.db.get("readings", id))!;
        let allowed = 0;
        for (let time = 0; time < times; time++) if (await mayRead(ctx, reading)) allowed += 1;
        return allowed;
      });
    expect([await read("one", 170), await read("one", 170), await read("one", 170)]).toEqual([160, 160, 80]);
    expect(await read("another", 170)).toBe(160);
  });
});

describe("privacy", () => {
  test("another visitor sees neither a check nor a recording", async () => {
    const check = await ask();
    const recording = await t.mutation(api.listening.recordings.startSample, { visitorKey: ANNA });
    await settle();
    await expect(open(check, BEN)).rejects.toThrow();
    await expect(t.query(api.listening.recordings.open, { visitorKey: BEN, recording })).rejects.toThrow();
    expect(await t.query(api.checks.checks.mine, { visitorKey: BEN })).toEqual([]);
    await expect(open(check, "short")).rejects.toThrow();
  });

  test("everything is erased after a day", async () => {
    const recording = await t.mutation(api.listening.recordings.startSample, { visitorKey: ANNA });
    await ask();
    await settle();
    vi.setSystemTime(Date.now() + DAY + 1);
    await t.mutation(internal.crons.eraseExpired, {});
    await settle();
    await expect(t.query(api.listening.recordings.open, { visitorKey: ANNA, recording })).rejects.toThrow();
    const left = await t.run(async (ctx) => {
      const tables = ["recordings", "readings", "lines", "statements", "checks", "excerpts"] as const;
      return Promise.all(tables.map(async (table) => (await ctx.db.query(table).collect()).length));
    });
    expect(left).toEqual([0, 0, 0, 0, 0, 0]);
  });

  test("very long interviews do not hold up the erasing", async () => {
    const expiresAt = Date.now() - 1;
    await t.run(async (ctx) => {
      const row = { visitor: BEN, title: "", source: "file" as const, speakers: [], finished: true, expiresAt };
      await Promise.all([1, 2, 3, 4].map(() => ctx.db.insert("recordings", row)));
    });
    for (const recording of await t.run(async (ctx) => (await ctx.db.query("recordings").collect()).map((row) => row._id)))
      await t.run(async (ctx) => {
        for (let order = 0; order < 500; order++) await ctx.db.insert("lines", { recording, order, label: "A", seconds: order, text: "語".repeat(4000) });
      });
    await t.mutation(internal.crons.eraseExpired, {});
    await settle();
    expect(await t.run(async (ctx) => (await ctx.db.query("recordings").collect()).length)).toBe(0);
  });

  test("a sentence is erased together with its interview", async () => {
    const recording = await t.mutation(api.listening.recordings.startSample, { visitorKey: ANNA });
    await settle();
    vi.setSystemTime(Date.now() + DAY - HOUR);
    const { lines } = await t.query(api.listening.recordings.open, { visitorKey: ANNA, recording });
    const check = await t.mutation(api.checks.checks.checkLine, { visitorKey: ANNA, line: lines[3]!._id });
    await settle();
    vi.setSystemTime(Date.now() + HOUR + 1);
    await t.mutation(internal.crons.eraseExpired, {});
    await settle();
    await expect(open(check)).rejects.toThrow();
  });
});

describe("listening", () => {
  const start = () => t.mutation(api.listening.recordings.start, { visitorKey: ANNA, title: "Morning show", source: "tab" });
  const say = (recording: Id<"recordings">, order: number, text: string) =>
    t.mutation(api.listening.lines.add, { visitorKey: ANNA, recording, order, label: "A", seconds: order * 5, text });
  const page = (recording: Id<"recordings">) => t.query(api.listening.recordings.open, { visitorKey: ANNA, recording });

  test("marks sentences in new lines and checks them for a named speaker", async () => {
    const recording = await start();
    await say(recording, 0, "Good morning. Everybody should pay for the tram.");
    await say(recording, 0, "The same turn sent twice.");
    await settle();
    await say(recording, 1, "We will never close a line.");
    await settle();
    const { lines, statements } = await page(recording);
    expect(lines).toHaveLength(2);
    expect(statements.map((one) => one.sentence)).toEqual(["Everybody should pay for the tram.", "We will never close a line."]);

    const check = () => t.mutation(api.checks.checks.checkLine, { visitorKey: ANNA, line: lines[0]!._id, statement: statements[0]!._id });
    await expect(check()).rejects.toMatchObject({ data: { kind: "unnamed" } });
    await t.mutation(api.listening.recordings.nameSpeaker, { visitorKey: ANNA, recording, label: "A", name: " Alex  Rowe " });
    const id = await check();
    await settle();
    expect(await open(id)).toMatchObject({ stage: "done", name: "Alex Rowe", sentence: SENTENCE, heardIn: "Morning show" });
    // The whole line was clicked just before its mark arrived: the same check, not a second one that the page never shows.
    expect(await t.mutation(api.checks.checks.checkLine, { visitorKey: ANNA, line: lines[0]!._id })).toBe(id);
  });

  test("the visitor decides whose words they are when the voices were mixed up", async () => {
    const recording = await start();
    await say(recording, 0, "Do you like the fares?");
    await t.mutation(api.listening.lines.add, { visitorKey: ANNA, recording, order: 1, label: "B", seconds: 4, text: "I do." });
    await say(recording, 2, "No, everybody should pay for the tram.");
    await settle();
    await t.mutation(api.listening.recordings.nameSpeaker, { visitorKey: ANNA, recording, label: "B", name: "Alex Rowe" });
    const { lines, statements } = await page(recording);
    expect(statements).toMatchObject([{ line: lines[2]!._id, fits: "B" }]);

    const setVoice = (label?: string, visitorKey = ANNA) =>
      t.mutation(api.listening.lines.setVoice, { visitorKey, line: lines[2]!._id, statement: statements[0]!._id, label });
    await expect(setVoice("B", BEN)).rejects.toThrow();
    await setVoice("Q");
    expect((await page(recording)).statements[0]).toMatchObject({ fits: "B" });
    await setVoice("B");
    const after = await page(recording);
    expect(after.statements[0]).toMatchObject({ voice: "B" });
    expect(after.statements[0]!.fits).toBeUndefined();
    // The rest of the turn may be somebody else's.
    expect(after.lines[2]!.label).toBe("A");
    const id = await t.mutation(api.checks.checks.checkLine, { visitorKey: ANNA, line: lines[2]!._id, statement: statements[0]!._id });
    expect((await open(id)).name).toBe("Alex Rowe");

    await setVoice();
    expect((await page(recording)).speakers.map(({ label }) => label)).toEqual(["A", "B", "Z"]);
    expect((await page(recording)).statements[0]).toMatchObject({ voice: "Z" });
  });

  test("what the visitor says about a voice counts more than what Claude thought meanwhile", async () => {
    const recording = await start();
    await t.mutation(api.listening.lines.add, { visitorKey: ANNA, recording, order: 0, label: "B", seconds: 0, text: "I do." });
    await say(recording, 1, "No, everybody should pay for the tram.");
    const line = (await page(recording)).lines[1]!._id;
    await t.mutation(api.listening.lines.setVoice, { visitorKey: ANNA, line });
    // Claude was shown the old label.
    const marks = { recording, last: line, names: [], statements: [{ line, heard: "A", voice: "B", sentence: "No, everybody should pay for the tram.", topic: "fares" }] };
    await t.mutation(internal.listening.lines.saveMarks, marks);
    const { lines, statements } = await page(recording);
    expect(lines[1]!.label).toBe("Z");
    expect(statements[0]!.fits).toBeUndefined();
  });

  test("a reading that was lost does not end the marking", async () => {
    const recording = await start();
    await t.run(async (ctx) => {
      const reading = await ctx.db.query("readings").first();
      await ctx.db.patch("readings", reading!._id, { askedAt: Date.now() });
    });
    await say(recording, 0, SENTENCE);
    await settle();
    expect((await page(recording)).statements).toEqual([]);
    vi.setSystemTime(Date.now() + HOUR);
    await say(recording, 1, "We will never close a line.");
    await settle();
    expect((await page(recording)).statements).toHaveLength(2);
  });

  test("a voice is looked up once, and again when it was somebody else", async () => {
    const recording = await start();
    await say(recording, 0, SENTENCE);
    await say(recording, 1, "We will never close a line.");
    await say(recording, 2, "Night trams should always run.");
    const name = (name: string) => t.mutation(api.listening.recordings.nameSpeaker, { visitorKey: ANNA, recording, label: "A", name });
    await name("Sam Lee");
    const { lines } = await page(recording);
    const check = async (line: number) => {
      const id = await t.mutation(api.checks.checks.checkLine, { visitorKey: ANNA, line: lines[line]!._id });
      await vi.advanceTimersByTimeAsync(5_000);
      await t.finishInProgressScheduledFunctions();
      return id;
    };
    const lookups = () => calls.filter((call) => call.tool === "entities/search").length;

    const first = await check(0);
    expect((await open(first)).stage).toBe("asking");
    await t.mutation(api.checks.checks.choosePerson, { visitorKey: ANNA, check: first, slug: "sam-lee" });
    await settle();
    const second = await check(1);
    await settle();
    expect(await open(second)).toMatchObject({ stage: "done", person: { slug: "sam-lee" } });
    expect(lookups()).toBe(1);

    vi.setSystemTime(Date.now() + DAY / 2); // New credits.
    await t.mutation(api.checks.checks.anotherPerson, { visitorKey: ANNA, check: second });
    await settle();
    const third = await check(2);
    await settle();
    expect(await open(third)).toMatchObject({ stage: "done", person: { slug: "sam-lee-2" } });
    expect(lookups()).toBe(2);
    await name("Alex Rowe");
    expect((await page(recording)).speakers[0]).not.toHaveProperty("person");
  });

  test("an older interview is compared with what came before it", async () => {
    const recording = await start();
    await say(recording, 0, SENTENCE);
    await t.mutation(api.listening.recordings.nameSpeaker, { visitorKey: ANNA, recording, label: "A", name: "Alex Rowe" });
    const line = (await page(recording)).lines[0]!._id;
    const saidAt = Date.parse("2024-05-20T12:00:00Z");
    const setDate = (date: number, visitorKey = ANNA) => t.mutation(api.listening.recordings.setDate, { visitorKey, recording, saidAt: date });
    await expect(setDate(saidAt, BEN)).rejects.toThrow();
    await expect(setDate(Date.now() + 2 * DAY)).rejects.toMatchObject({ data: { kind: "input", field: "date" } });
    const today = await t.mutation(api.checks.checks.checkLine, { visitorKey: ANNA, line });
    await setDate(saidAt);
    const older = await t.mutation(api.checks.checks.checkLine, { visitorKey: ANNA, line });
    expect(older).not.toBe(today);
    await settle();
    expect((await open(older)).saidAt).toBe(saidAt);
    expect(calls.filter((call) => call.tool === "podcasts/episodes/search").map((call) => JSON.stringify(call.options).match(/2024-03-21|2026-10-28/)?.[0]).sort()).toEqual(["2024-03-21", "2026-10-28"]);
  });

  test("a second click does not pay a second time", async () => {
    const recording = await start();
    await say(recording, 0, SENTENCE);
    await t.mutation(api.listening.recordings.nameSpeaker, { visitorKey: ANNA, recording, label: "A", name: "Alex Rowe" });
    const line = (await page(recording)).lines[0]!._id;
    const click = () => t.mutation(api.checks.checks.checkLine, { visitorKey: ANNA, line });
    expect(await click()).toBe(await click());
    expect(await credits()).toMatchObject({ reserved: MOST_A_CHECK_COSTS });
    // The mark arrives after the check, and must not cut the checked line.
    await settle();
    expect((await page(recording)).statements).toEqual([]);
  });

  test("endless text reaches Claude only up to a limit", async () => {
    const recording = await start();
    const asked: number[] = [];
    breaks = (path, _, body) => (path === "/v1/messages" ? (asked.push(body.length), null) : null);
    for (let order = 0; order < 200; order++) {
      await say(recording, order, "word ".repeat(800));
      if (order % 5 === 0) await settle();
    }
    await settle();
    expect((await page(recording)).lines.length).toBe(15);
    expect(asked.reduce((sum, length) => sum + length, 0)).toBeLessThan(120_000);
    await t.mutation(api.listening.recordings.finish, { visitorKey: ANNA, recording });
    await say(recording, 300, "Too late.");
    expect((await page(recording)).lines.length).toBe(15);
  });

  test("goes on when Claude cannot mark", async () => {
    breaks = (path) => (path === "/v1/messages" ? 400 : null);
    const recording = await start();
    await say(recording, 0, "Everybody should pay for the tram.");
    await settle();
    expect(await page(recording)).toMatchObject({ statements: [], lines: [{ text: "Everybody should pay for the tram." }] });
  });

  test("gives a token only for the visitor's own open recording", async () => {
    const recording = await start();
    expect(await t.action(api.listening.token.mint, { visitorKey: ANNA, recording })).toBe("stand-in-token");
    await expect(t.action(api.listening.token.mint, { visitorKey: BEN, recording })).rejects.toThrow();
    await t.mutation(api.listening.recordings.finish, { visitorKey: ANNA, recording });
    await expect(t.action(api.listening.token.mint, { visitorKey: ANNA, recording })).rejects.toThrow();
  });
});

describe("the sample", () => {
  const startSample = (visitorKey = ANNA) => t.mutation(api.listening.recordings.startSample, { visitorKey });
  const page = (recording: Id<"recordings">, visitorKey = ANNA) => t.query(api.listening.recordings.open, { visitorKey, recording });
  const checkFirst = async (recording: Id<"recordings">, visitorKey = ANNA) => {
    const [marked] = (await page(recording, visitorKey)).statements;
    return t.mutation(api.checks.checks.checkLine, { visitorKey, line: marked!.line, statement: marked!._id });
  };

  test("runs through every step without archive credits, and asks Claude once for everybody", async () => {
    let asked = 0;
    breaks = (path) => (path === "/v1/messages" && asked++, null);
    const run = async (visitorKey: string) => {
      const recording = await startSample(visitorKey);
      await settle();
      const { statements, lines, finished } = await page(recording, visitorKey);
      expect({ lines: lines.length, finished }).toEqual({ lines: 10, finished: true });
      const check = await checkFirst(recording, visitorKey);
      await settle();
      const { stage, sample, quotes } = await open(check, visitorKey);
      expect({ stage, sample }).toEqual({ stage: "done", sample: true });
      expect(quotes.map((quote) => quote.show)).toContain("Second Shift");
      return statements.map((one) => one.sentence);
    };
    const marked = await run(ANNA);
    expect(marked).toHaveLength(new Set(marked).size);
    // Two halves of the interview and one answer.
    expect(asked).toBe(3);
    breaks = (path) => (path === "/v1/messages" ? 500 : null);
    expect(await run(BEN)).toEqual(marked);
    expect(calls).toEqual([]);
    expect(await credits()).toBeNull();
  });

  test("plays again from the start, also when a check still runs", async () => {
    const recording = await startSample();
    expect(await startSample()).toBe(recording);
    await settle();
    const { statements } = await page(recording);
    const check = await checkFirst(recording);
    await vi.advanceTimersByTimeAsync(1);

    expect(await startSample()).toBe(recording);
    expect(await page(recording)).toMatchObject({ lines: [], statements: [], checks: [], finished: false });
    await settle();
    await expect(open(check)).rejects.toThrow();
    const again = await page(recording);
    expect(again).toMatchObject({ finished: true, checks: [] });
    expect(again.lines).toHaveLength(10);
    expect(again.statements.map((one) => one.sentence)).toEqual(statements.map((one) => one.sentence));
  });
});
