/** Local stand-ins for the three services. The server tests call them directly, the browser tests over HTTP.
 *  Every person, show and word here is invented. */
type Json = Record<string, unknown>;

const day = (date: string) => `${date}T08:00:00Z`;
const ROWE = { slug: "alex-rowe", name: "Alex Rowe", description: "Invented head of a tram company" };
const LEES = [
  { slug: "sam-lee", name: "Sam Lee", description: "Invented chess teacher" },
  { slug: "sam-lee-2", name: "Sam Lee", description: "Invented tram driver" },
];

const row = (id: string, date: string, person: typeof ROWE, said: string) => ({
  episode: { id, slug: id, title: `Episode ${id}`, published_at: day(date), podcast: { slug: "night-line", title: "Night Line" }, web_url: `https://archive.test/${id}` },
  url: `https://archive.test/${id}?at=60`,
  windows: [
    {
      lines: [
        { speaker: "Host Person", role: "HOST", start_seconds: 55, end_seconds: 60, text: "What about fares?" },
        { speaker: `Dr. ${person.name}`, role: "GUEST", start_seconds: 60, end_seconds: 70, text: said },
        { speaker: "Host Person", role: "HOST", start_seconds: 70, end_seconds: 75, text: "Noted." },
      ],
    },
  ],
  speakers: [
    { name: "Host Person", role: "HOST" },
    { name: `Dr. ${person.name}`, role: "GUEST", person },
  ],
});

/** Kim Vale is only found through the show, as happens with people who have hundreds of episodes. */
const VALE = { slug: "kim-vale", name: "Kim Vale", description: "Invented baker" };
const PEOPLE = [ROWE, ...LEES, VALE];

function archive(capability: string, options: Json): { data: unknown; cost: number } {
  if (capability === "entities/search") {
    const wanted = String(options.q).toLowerCase();
    return { cost: 5, data: { data: PEOPLE.filter((one) => one.name.toLowerCase() === wanted).map((person) => ({ type: "person", match_quality: "exact", person })) } };
  }
  if (capability === "podcasts/episodes/list") return { cost: 5, data: { data: [{ podcast: { slug: "night-line", title: "Night Line" } }] } };
  if (capability === "podcasts/episode") return { cost: 5, data: { url: "https://shows.test/night-line/fares.mp3", podcast: { title: "Night Line" } } };
  const person = PEOPLE.find((one) => one.slug === options.entity_id) ?? VALE;
  if (options.entity_id === VALE.slug) return { cost: 15, data: { data: [] } };
  return {
    cost: 15,
    data: { data: [row("fares-2019", "2019-05-04", person, "Trams should be free for everyone."), row("fares-2022", "2022-02-11", person, "A small fare is fair.")] },
  };
}

type Material = { lines?: { line: number; label: string; text: string; fresh: boolean }[]; person?: string; excerpts?: { excerpt: number; lines: { line: number; speaker: string }[] }[] };

/** An answer that starts with "No, " is taken for the words of voice B, whoever it was heard from. */
function claude(material: Material): Json {
  if (material.lines) {
    const marked = material.lines.filter(({ fresh, text }) => fresh && /\b(never|always|better|should)\b/i.test(text));
    return { statements: marked.slice(0, 3).map(({ line, label, text }) => ({ line, voice: text.startsWith("No, ") ? "B" : label, sentence: text.match(/[^.?!]*\b(never|always|better|should)\b[^.?!]*[.?!]/i)![0].trim(), topic: "the subject" })), names: [] };
  }
  if (!material.excerpts) return { topic: "tram fares, paying for public transport" };
  const mentions = material.excerpts.flatMap(({ excerpt, lines }) => {
    const spoken = lines.filter((line) => line.speaker === material.person).at(-1);
    return spoken ? [{ excerpt, first: spoken.line, last: spoken.line }] : [];
  });
  return { mentions, main: mentions[1]?.excerpt ?? mentions[0]?.excerpt ?? null };
}

/** Answers a request the way the real service would, or null for an address that is not ours. A free answer leaves the
 *  day's credits of the local server alone. */
export function standIn(path: string, body: Json, free = false): Json | null {
  if (path === "/v2/scrape") {
    const { capability, options } = body.alexandria as { capability: string; options: Json };
    const { data, cost } = archive(capability, options);
    return { success: true, data: { alexandria: [{ provider: "particle", capability, creditsCost: free ? 0 : cost, data }] } };
  }
  if (path === "/v2/team/credit-usage") return { success: true, data: { remainingCredits: 1000, planCredits: 1000, billingPeriodEnd: "2027-01-12T00:00:00Z" } };
  if (path === "/v1/messages") {
    const text = JSON.stringify(claude(JSON.parse((body.messages as { content: string }[])[0]!.content) as Material));
    return { id: "msg_1", type: "message", role: "assistant", model: "stand-in", content: [{ type: "text", text }], stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } };
  }
  if (path === "/v1/token") return { token: "stand-in-token", expires_in_seconds: 60 };
  return null;
}
