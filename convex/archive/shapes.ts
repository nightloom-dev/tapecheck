import { z } from "zod";
import { webLink } from "../../core/links";
import { bySentence, type Excerpt, isSpokenBy, type Line, type Person } from "../../core/quotes";

/** What the archive returns, reduced to what we use. Unknown fields are ignored, broken rows are dropped. */
const named = z.object({ slug: z.string(), name: z.string(), description: z.string().nullish() });

const personRow = z.object({ match_quality: z.string(), person: named });

const show = z.object({ title: z.string(), slug: z.string().nullish() });

const searchRow = z.object({
  episode: z.object({
    id: z.string(),
    title: z.string(),
    published_at: z.string(),
    podcast: show,
    web_url: z.string().nullish(),
  }),
  url: z.string().nullish(),
  windows: z.array(
    z.object({
      lines: z.array(
        z.object({ speaker: z.string().nullish(), role: z.string().nullish(), start_seconds: z.number(), end_seconds: z.number().nullish(), text: z.string() }),
      ),
    }),
  ),
  speakers: z.array(z.object({ name: z.string(), role: z.string().nullish(), person: named.nullish() })).nullish(),
});

const episodeRow = z.object({
  url: z.string().nullish(),
  podcast: show.nullish(),
  videos: z.array(z.object({ url: z.string().nullish() })).nullish(),
});

const rows = <Row>(data: unknown, row: z.ZodType<Row>): Row[] => {
  const list = (data as { data?: unknown } | null)?.data;
  return Array.isArray(list) ? list.flatMap((item) => row.safeParse(item).data ?? []) : [];
};

export function readPeople(data: unknown): { person: Person; exact: boolean }[] {
  return rows(data, personRow).map(({ person, match_quality }) => ({
    person: { slug: person.slug, name: person.name, about: person.description ?? "" },
    exact: match_quality === "exact",
  }));
}

export const readShows = (data: unknown) => rows(data, episodeRow).map((episode) => episode.podcast?.slug);

/** Longer silence between two lines means that something between them was left out. */
const GAP = 90;

/** One excerpt for every stretch of talk: words from two moments of an episode never stand next to each other. */
export function readExcerpts(data: unknown, person: Person): Excerpt[] {
  return rows(data, searchRow).flatMap(({ episode, url, windows, speakers }) => {
    const link = webLink(url) ?? webLink(episode.web_url);
    const publishedAt = Date.parse(episode.published_at);
    if (!link || Number.isNaN(publishedAt)) return [];
    // Where the archive recognised a speaker, only that decides. Names are compared for the others.
    const known = new Map((speakers ?? []).map((speaker) => [speaker.name, speaker.person]));
    const lines = windows
      .flatMap((window) => window.lines)
      .map((line) => {
        const speaker = line.speaker ?? "Unknown speaker";
        const recognised = known.get(speaker);
        return {
          speaker: recognised?.slug === person.slug ? person.name : speaker,
          host: line.role?.toLowerCase() === "host",
          theirs: recognised ? recognised.slug === person.slug : isSpokenBy(speaker, person.name),
          seconds: line.start_seconds,
          end: line.end_seconds ?? line.start_seconds,
          text: line.text.trim(),
        };
      })
      .sort((a, b) => a.seconds - b.seconds)
      // Neighbouring windows overlap.
      .filter((line, index, all) => index === 0 || line.seconds !== all[index - 1]!.seconds || line.text !== all[index - 1]!.text);
    const stretches: Line[][] = [];
    let heardUntil = -Infinity;
    for (const { end, ...line } of lines) {
      if (line.seconds - heardUntil > GAP) stretches.push([]);
      stretches.at(-1)!.push(...bySentence(line, end));
      heardUntil = Math.max(heardUntil, end);
    }
    const hosts = (speakers ?? []).filter((speaker) => speaker.role?.toLowerCase() === "host").map((speaker) => speaker.name);
    return stretches.map((stretch) => ({ episodeId: episode.id, show: episode.podcast.title, episode: episode.title, hosts, publishedAt, link, lines: stretch }));
  });
}

/** A video opens at the right moment, so it is preferred to the audio file. */
export function readOriginal(data: unknown): string | null {
  const body = (data as { data?: unknown } | null)?.data ?? data;
  const episode = episodeRow.safeParse(body).data;
  const video = episode?.videos?.map(({ url }) => webLink(url)).find(Boolean);
  return video ?? webLink(episode?.url);
}
