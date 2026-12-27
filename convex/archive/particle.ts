import { EARLIER_MEANS } from "../../core/dates";
import { type Excerpt, isSpokenBy, type Person } from "../../core/quotes";
import { mostFrequentShow } from "../../core/shows";
import { askArchive, requestId } from "./firecrawl";
import { readExcerpts, readOriginal, readPeople, readShows } from "./shapes";

/** Called with the price of each paid step. */
export type Pay = (step: string, cost: number) => Promise<void>;

const ENOUGH = 2;
const RESULTS = 15;
const LINES_AROUND = 6;

export async function findPeople(check: string, name: string, pay: Pay): Promise<{ person: Person; exact: boolean }[]> {
  const { data, cost } = await askArchive("entities/search", { q: name, type: "person", limit: 5 }, await requestId(`${check} people`));
  await pay("people", cost);
  return readPeople(data);
}

/** Searches by person first. That filter often returns nothing for people with hundreds of episodes,
 *  so a second search looks inside the show where they speak most. */
export async function findExcerpts(check: string, person: Person, topic: string, saidAt: number, pay: Pay): Promise<Excerpt[]> {
  const until = new Date(saidAt - EARLIER_MEANS).toISOString().slice(0, 10);
  const search = async (step: string, where: Record<string, string>) => {
    const options = { semantic_search: topic, until, context: LINES_AROUND, limit: RESULTS, ...where };
    const { data, cost } = await askArchive("podcasts/episodes/search", options, await requestId(`${check} ${step}`));
    await pay(step, cost);
    return readExcerpts(data, person).filter((excerpt) => excerpt.lines.some((line) => isSpokenBy(line.speaker, person.name)));
  };

  const byPerson = await search("search", { entity_id: person.slug, role: "speaker" });
  if (byPerson.length >= ENOUGH) return byPerson;

  const { data, cost } = await askArchive(
    "podcasts/episodes/list",
    { person_id: person.slug, role: "speaker", published_before: until, limit: 100 },
    await requestId(`${check} episodes`),
  );
  await pay("episodes", cost);
  const show = mostFrequentShow(readShows(data));
  return show ? [...byPerson, ...(await search("searchShow", { podcast_id: show }))] : byPerson;
}

export async function findOriginal(check: string, episodeId: string, pay: Pay): Promise<string | null> {
  const { data, cost } = await askArchive("podcasts/episode", { id: episodeId }, await requestId(`${check} episode`));
  await pay("episode", cost);
  return readOriginal(data);
}
