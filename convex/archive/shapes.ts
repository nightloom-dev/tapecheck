import { z } from "zod";
import { webLink } from "../../core/links";
import type { Line } from "../../core/quotes";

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
        z.object({ speaker: z.string().nullish(), role: z.string().nullish(), start_seconds: z.number(), text: z.string() }),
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

export type Person = { slug: string; name: string; about: string };
export type Excerpt = {
  episodeId: string;
  show: string;
  episode: string;
  hosts: string[];
  publishedAt: number;
  link: string;
  lines: Line[];
};

export function readPeople(data: unknown): { person: Person; exact: boolean }[] {
  return rows(data, personRow).map(({ person, match_quality }) => ({
    person: { slug: person.slug, name: person.name, about: person.description ?? "" },
    exact: match_quality === "exact",
  }));
}

export const readShows = (data: unknown) => rows(data, episodeRow).map((episode) => episode.podcast?.slug);

export function readExcerpts(data: unknown, person: Person): Excerpt[] {
  return rows(data, searchRow).flatMap(({ episode, url, windows, speakers }) => {
    const link = webLink(url) ?? webLink(episode.web_url);
    const publishedAt = Date.parse(episode.published_at);
    if (!link || Number.isNaN(publishedAt)) return [];
    // The archive knows which speaker is our person even when it writes the name differently.
    const known = new Map((speakers ?? []).map((speaker) => [speaker.name, speaker.person]));
    const lines = windows
      .flatMap((window) => window.lines)
      .map((line) => ({
        speaker: known.get(line.speaker ?? "")?.slug === person.slug ? person.name : (line.speaker ?? "Unknown speaker"),
        host: line.role?.toLowerCase() === "host",
        seconds: line.start_seconds,
        text: line.text.trim(),
      }))
      .sort((a, b) => a.seconds - b.seconds)
      // Neighbouring windows overlap.
      .filter((line, index, all) => index === 0 || line.seconds !== all[index - 1]!.seconds || line.text !== all[index - 1]!.text);
    const hosts = (speakers ?? []).filter((speaker) => speaker.role?.toLowerCase() === "host").map((speaker) => speaker.name);
    return [{ episodeId: episode.id, show: episode.podcast.title, episode: episode.title, hosts, publishedAt, link, lines }];
  });
}

/** A video opens at the right moment, so it is preferred to the audio file. */
export function readOriginal(data: unknown): string | null {
  const body = (data as { data?: unknown } | null)?.data ?? data;
  const episode = episodeRow.safeParse(body).data;
  const video = episode?.videos?.map(({ url }) => webLink(url)).find(Boolean);
  return video ?? webLink(episode?.url);
}
