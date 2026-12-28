import { describe, expect, test } from "vitest";
import { readExcerpts } from "../convex/archive/shapes";
import { canAffordCheck, dayOf, MOST_A_CHECK_COSTS } from "../core/credits";
import { timeBetween, timecode, dayToType, dayTyped, nowOrLater } from "../core/dates";
import { isAudioFile, linkAtMoment, webLink } from "../core/links";
import { bySentence, cutAtSentences, findSentence, isSpokenBy, quoteFrom, type Line } from "../core/quotes";
import { networkOf } from "../core/network";
import { mostFrequentShow } from "../core/shows";
import { timeline } from "../core/timeline";
import { NOBODY, readTurn } from "../core/turns";

const at = (day: string) => Date.parse(`${day}T00:00:00Z`);
const line = (speaker: string, text: string): Line => ({ speaker, host: speaker.startsWith("Marcus"), theirs: speaker === "Dana Whitlock", seconds: 0, text });
const tape = [
  line("Marcus Oyelaran", "So where does the money come from?"),
  line("Dana Whitlock", "Membership."),
  line("Dana Whitlock", "The day you see an ad, we ran out of ideas."),
  line("Marcus Oyelaran", "I'm keeping that clip."),
  line("Dana Whitlock", "Please do."),
];

describe("quotes", () => {
  test("copies the person's own lines with the ones around them", () => {
    const quote = quoteFrom(tape, 2, 2)!;
    expect(quote.lines[quote.first]!.text).toContain("ran out of ideas");
    expect(quote.lines).toHaveLength(5);
  });
  test.each([
    ["the host's line", 3, 3],
    ["a span that includes the host", 2, 4],
    ["a line that does not exist", 9, 9],
    ["a span turned around", 2, 1],
    ["not a line number", 1.5, 2],
  ])("refuses %s", (_, first, last) => expect(quoteFrom(tape, first, last)).toBeNull());

  test.each([
    ["Dr. Dana Whitlock", true],
    ["Whitlock", true],
    ["Dan Whitlock", true],
    ["Peter Whitlock", false],
    ["Dana White", false],
    ["Speaker 2", false],
  ])("%s is Dana Whitlock: %s", (speaker, same) => expect(isSpokenBy(speaker, "Dana Whitlock")).toBe(same));

  test.each([
    ["Peter Rowe Jr.", "Peter Rowe"],
    ["Peter Rowe", "Peter Rowe Jr."],
    ["Rowe", "Peter Rowe Jr."],
    ["Willow Smith", "Will Smith"],
    ["Peter H. W. Rowe", "Peter W. Rowe"],
  ])("%s is not %s", (speaker, person) => expect(isSpokenBy(speaker, person)).toBe(false));

  test("a son keeps his own words", () => expect(isSpokenBy("Peter Rowe Jr.", "Peter A. Rowe Jr.")).toBe(true));

  test("in a search answer the archive's own recognition decides, and distant moments stay apart", () => {
    const person = { slug: "sam-lee", name: "Sam Lee", about: "" };
    const said = (speaker: string, start_seconds: number, text: string) => ({ speaker, role: "GUEST", start_seconds, end_seconds: start_seconds + 5, text });
    const [first, second, ...more] = readExcerpts(
      {
        data: [
          {
            episode: { id: "e", title: "E", published_at: "2020-01-01T00:00:00Z", podcast: { title: "P" }, web_url: "https://archive.test/e" },
            windows: [{ lines: [said("S. Lee", 100, "Mine."), said("Sam Lee", 106, "His.")] }, { lines: [said("Lee", 2400, "Mine again.")] }],
            speakers: [
              { name: "S. Lee", person: { slug: "sam-lee", name: "Sam Lee" } },
              { name: "Sam Lee", person: { slug: "sam-lee-2", name: "Sam Lee" } },
            ],
          },
        ],
      },
      person,
    );
    expect(first!.lines.map(({ text, theirs }) => [text, theirs])).toEqual([["Mine.", true], ["His.", false]]);
    expect(second!.lines.map(({ text, theirs }) => [text, theirs])).toEqual([["Mine again.", true]]);
    expect(more).toEqual([]);
  });

  test("cuts a long turn into sentences and shares out its time", () => {
    const text = "No. I asked Dr. Whitlock about it in the U.S. office last spring. Would we ever do it? We would not, and 2030 is far away.";
    const cut = bySentence({ ...line("Dana Whitlock", text), seconds: 100 }, 160);
    expect(cut.map((one) => one.text)).toEqual(["No. I asked Dr. Whitlock about it in the U.S. office last spring.", "Would we ever do it? We would not, and 2030 is far away."]);
    expect(cut.map((one) => one.text).join(" ")).toBe(text);
    expect(cut.map((one) => Math.round(one.seconds))).toEqual([100, 132]);
  });

  test("finds the marked sentence as it stands in the line", () => {
    expect(findSentence("Every quarter. We built it, it works.", "we built it, it works.")).toBe("We built it, it works.");
    expect(findSentence("Every quarter.", "We built it, it works.")).toBeNull();
  });
});

test("the most frequent show wins, the most recent one on a tie", () => {
  expect(mostFrequentShow(["a", "b", null, "b"])).toBe("b");
  expect(mostFrequentShow(["a", "b"])).toBe("a");
  expect(mostFrequentShow([])).toBeNull();
});

test("a check starts only when its highest price fits the day", () => {
  expect(MOST_A_CHECK_COSTS).toBe(45);
  expect(canAffordCheck({ spent: 55, reserved: 0 }, 100)).toBe(true);
  expect(canAffordCheck({ spent: 55, reserved: 1 }, 100)).toBe(false);
  expect(dayOf(at("2026-12-27"))).toBe("2026-12-27");
});

test.each([
  ["2021-03-14", "2026-12-22", "5 years 9 months"],
  ["2025-12-22", "2026-12-22", "1 year"],
  ["2026-08-30", "2026-12-22", "3 months"],
  ["2026-12-10", "2026-12-22", "12 days"],
])("%s to %s is %s", (earlier, later, words) => expect(timeBetween(at(earlier), at(later))).toBe(words));

test("timecodes", () => {
  expect([5, 201, 3729].map(timecode)).toEqual(["0:05", "3:21", "1:02:09"]);
});

test("links", () => {
  expect(webLink("javascript:alert(1)")).toBeNull();
  expect(webLink("not a link")).toBeNull();
  expect(linkAtMoment("https://www.youtube.com/watch?v=abc", 61.9)).toBe("https://www.youtube.com/watch?v=abc&t=61s");
  expect(linkAtMoment("https://example.com/a.mp3", 61)).toBe("https://example.com/a.mp3#t=61");
  expect(linkAtMoment("https://example.com/episode", 61)).toBe("https://example.com/episode");
  expect(["https://example.com/a.MP3?from=feed", "https://example.com/a.mp3/page", "https://example.com/?file=a.mp3"].map(isAudioFile)).toEqual([true, false, false]);
});

describe("turns", () => {
  const message = { type: "Turn", transcript: " Hello there. ", speaker_label: "A", end_of_turn: true, words: [{ start: 1500 }] };

  test("are read from the transcription's messages", () => {
    expect(readTurn(message, 1, 0)).toEqual({ label: "A", seconds: 1.5, text: "Hello there.", finished: true });
    expect(readTurn({ ...message, end_of_turn: false }, 1, 0)?.finished).toBe(false);
    expect(readTurn({ type: "Begin" }, 1, 0)).toBeNull();
    expect(readTurn({ ...message, transcript: "" }, 1, 0)).toBeNull();
  });

  test("of a second connection keep the clock and do not reuse its letters", () => {
    expect(readTurn(message, 2, 60)).toMatchObject({ label: "A2", seconds: 61.5 });
  });

  test("without a recognised voice belong to nobody", () => {
    expect(readTurn({ ...message, speaker_label: "UNKNOWN" }, 1, 0)?.label).toBe(NOBODY);
    expect(readTurn({ ...message, speaker_label: null }, 2, 0)?.label).toBe(NOBODY);
  });
});

describe("a line cut at its sentences", () => {
  test("gives every sentence its own piece and loses no words", () => {
    const text = "Well. Trams must be free. I said so. Nobody should pay. Right?";
    const pieces = cutAtSentences(text, [{ sentence: "Nobody should pay." }, { sentence: "Trams must be free." }]);
    expect(pieces.map((piece) => piece.mark?.sentence)).toEqual(["Trams must be free.", "Nobody should pay."]);
    expect(pieces.map((piece) => piece.before + (piece.mark?.sentence ?? "") + piece.after).join("")).toBe(text);
  });
  test("stays whole without sentences, and keeps the first of two that overlap", () => {
    expect(cutAtSentences("Nothing here.", [])).toEqual([{ before: "Nothing here.", mark: null, after: "" }]);
    expect(cutAtSentences("Trams must be free.", [{ sentence: "Trams must be free." }, { sentence: "must be free." }])).toHaveLength(1);
  });
});

describe("the time line", () => {
  const labels = (from: string, to: string) => timeline(at(from), at(to)).ticks.map((tick) => tick.label);
  test("marks years, and fewer of them when there are many", () => {
    expect(labels("2017-10-09", "2026-12-22")).toEqual(["2017", "2018", "2019", "2020", "2021", "2022", "2023", "2024", "2025", "2026"]);
    expect(labels("2006-02-01", "2026-12-22").length).toBeLessThanOrEqual(10);
    expect(labels("2006-02-01", "2026-12-22")[0]).toBe("2005");
  });
  test("marks quarters when everything is recent", () => {
    expect(labels("2025-08-20", "2026-12-22")).toEqual(["Jul 2025", "Oct", "Jan 2026", "Apr", "Jul", "Oct"]);
    expect(labels("2026-10-20", "2026-12-22")).toEqual(["Oct 2026"]);
  });
  test("puts dates in order between the first label and today", () => {
    const { at: place } = timeline(at("2017-10-09"), at("2026-12-22"));
    expect(place(at("2017-01-01"))).toBe(0);
    expect(place(at("2021-03-14"))).toBeGreaterThan(place(at("2017-10-09")));
    expect(place(at("2026-12-22"))).toBe(1);
  });
});

test("a network has another name every day, and all of an IPv6 network has one name", async () => {
  const today = at("2026-12-27");
  expect(await networkOf("203.0.113.7", today)).toMatch(/^[0-9a-f]{24}$/);
  expect(await networkOf("203.0.113.7", today)).not.toBe(await networkOf("203.0.113.7", at("2026-12-28")));
  expect(await networkOf("203.0.113.7", today)).not.toBe(await networkOf("203.0.113.8", today));
  expect(await networkOf("2001:db8:1:2:3:4:5:6", today)).toBe(await networkOf("2001:db8:1:2:aaaa::1", today));
  expect(await networkOf("127.0.0.1", today)).toBeNull();
});

test("a typed day is the same day on the reader's calendar, and an old interview is not called now", () => {
  expect(dayToType(dayTyped("2024-05-20"))).toBe("2024-05-20");
  expect(nowOrLater(Date.now())).toBe("Now");
  expect(nowOrLater(dayTyped("2024-05-20"))).toBe("Later");
});
