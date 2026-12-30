import { type Excerpt, type Person, quoteFrom } from "./quotes";

/** Everything here is invented: the people, the shows and the words. The sample runs through the same steps as a real
 *  check, and only the search is replaced by this list. */
export const SAMPLE_PEOPLE: Person[] = [
  { slug: "sample-dana-whitlock", name: "Dana Whitlock", about: "Invented founder of Harrow Foods, a grocery delivery company" },
];

export const SAMPLE_INTERVIEW = {
  title: "Dana Whitlock on the price of fast",
  show: "The Long Counter",
  speakers: [
    { label: "A", name: "Priya Raman" },
    { label: "B", name: "Dana Whitlock" },
  ],
  lines: [
    [178, "A", "Let's talk about money, because every grocery app I know is losing it."],
    [184, "B", "We were too, for six years. Last spring was the first quarter we weren't."],
    [192, "A", "You have thirty million people opening the app every week. Somebody must have said the word advertising by now."],
    [201, "B", "Every quarter. Now there are ads in the app, and I think they make it better."],
    [209, "A", "Better for whom?"],
    [211, "B", "For everybody. Sponsored shelves pay for free delivery. Nobody is losing anything."],
    [218, "A", "Let me push on that. You used to pay drivers by the hour."],
    [222, "B", "We still guarantee a floor. Per-order pay is what drivers ask us for."],
    [230, "A", "And the warehouses? You closed two of them this autumn."],
    [235, "B", "We closed two and opened three. I will never run this company without our own warehouses."],
  ] as [number, "A" | "B", string][],
};

const DANA = "Dana Whitlock";
const page = (path: string) => `https://example.com/invented/${path}`;
const talk = (host: string, lines: [number, string, string][]) =>
  lines.map(([seconds, speaker, text]) => ({ speaker, host: speaker === host, theirs: speaker === DANA, seconds, text }));

export const SAMPLE_EXCERPTS: Excerpt[] = [
  {
    episodeId: "sample-pilot",
    show: "Unit Economics",
    episode: "Pilot in three cities",
    hosts: ["Joel Brandt"],
    publishedAt: Date.parse("2017-10-09T00:00:00Z"),
    link: page("unit-economics/pilot-in-three-cities"),
    lines: talk("Joel Brandt", [
      [1104, "Joel Brandt", "Is there a second business hiding in there? Ads, data?"],
      [1112, DANA, "People tell us that every week."],
      [1120, DANA, "We looked at ads for a week and put it down."],
      [1127, "Joel Brandt", "A whole week."],
    ]),
  },
  {
    episodeId: "sample-midnight",
    show: "Second Shift",
    episode: "Groceries at midnight",
    hosts: ["Marcus Oyelaran"],
    publishedAt: Date.parse("2021-03-14T00:00:00Z"),
    link: page("second-shift/groceries-at-midnight"),
    lines: talk("Marcus Oyelaran", [
      [2452, "Marcus Oyelaran", "So where does the money come from if delivery is free?"],
      [2461, DANA, "Membership. People pay us, so we work for them."],
      [2467, DANA, "The day you see an ad next to your milk, you'll know we ran out of ideas."],
      [2475, "Marcus Oyelaran", "I'm keeping that clip."],
    ]),
  },
  {
    episodeId: "sample-drivers",
    show: "Second Shift",
    episode: "Who carries the bags",
    hosts: ["Marcus Oyelaran"],
    publishedAt: Date.parse("2022-08-21T00:00:00Z"),
    link: page("second-shift/who-carries-the-bags"),
    lines: talk("Marcus Oyelaran", [
      [905, "Marcus Oyelaran", "Would you ever pay drivers per order?"],
      [911, DANA, "No. An hour of someone's evening is an hour, whether the phone rings or not."],
      [920, DANA, "Per-order pay moves our risk onto the person with the bike."],
      [929, "Marcus Oyelaran", "Your competitors all do it."],
    ]),
  },
  {
    episodeId: "sample-raise",
    show: "Open Ledger",
    episode: "Harrow after the raise",
    hosts: ["Ines Falk"],
    publishedAt: Date.parse("2023-06-02T00:00:00Z"),
    link: page("open-ledger/harrow-after-the-raise"),
    lines: talk("Ines Falk", [
      [3131, "Ines Falk", "New investors, new questions. Advertising?"],
      [3139, DANA, "I won't say never. I'll say not while I can still sleep."],
      [3147, "Ines Falk", "And the warehouses, do you keep all of them?"],
      [3152, DANA, "The warehouses are the company. Take them away and we are a website."],
    ]),
  },
  {
    episodeId: "sample-cart",
    show: "Shelf Life",
    episode: "What a cart is worth",
    hosts: ["Tom Adeyemi"],
    publishedAt: Date.parse("2025-02-19T00:00:00Z"),
    link: page("shelf-life/what-a-cart-is-worth"),
    lines: talk("Tom Adeyemi", [
      [466, "Tom Adeyemi", "I saw a sponsored yoghurt in your app."],
      [475, DANA, "We're testing two sponsored slots in one city, and we'll tell people it's sponsored."],
      [483, "Tom Adeyemi", "And if it works?"],
      [486, DANA, "Then we'll have an argument in the office."],
    ]),
  },
];

const mentionOf = (episodeId: string, line: number, main = false) => {
  const excerpt = SAMPLE_EXCERPTS.find((one) => one.episodeId === episodeId)!;
  const { lines, first, last } = quoteFrom(excerpt.lines, line, line)!;
  return { ...excerpt, lines, quote: { first, last, main } };
};

/** Two finished checks for the first screen. One is seen at a glance, the other with every mention. */
export const SAMPLE_GLANCE = { seconds: 222, sentence: "Per-order pay is what drivers ask us for.", mentions: [mentionOf("sample-drivers", 2, true)] };
export const SAMPLE_SENTENCE = "Now there are ads in the app, and I think they make it better.";
export const SAMPLE_ANSWER = [mentionOf("sample-pilot", 2), mentionOf("sample-midnight", 2, true), mentionOf("sample-raise", 1), mentionOf("sample-cart", 1)];

/** Every finished check, in the order of the interview. The page /sample shows them without asking anybody. */
export const SAMPLE_CHECKS = [
  { sentence: SAMPLE_SENTENCE, mentions: SAMPLE_ANSWER },
  { sentence: SAMPLE_GLANCE.sentence, mentions: SAMPLE_GLANCE.mentions },
  { sentence: "I will never run this company without our own warehouses.", mentions: [mentionOf("sample-raise", 3, true)] },
];
