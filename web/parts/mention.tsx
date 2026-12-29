import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import type { Id } from "../../convex/_generated/dataModel";
import { publishedDay, timecode } from "../../core/dates";
import type { Excerpt } from "../../core/quotes";
import { Side } from "./Side";

/** An earlier moment as the server returns it: a few lines, some of which are the quote. The original is null when it was
 *  not found, and missing while nobody has asked for it. An example on the first screen belongs to no check. */
export type Mention = Omit<Excerpt, "episodeId"> & { check?: Id<"checks">; original?: string | null; quote: { first: number; last: number; main: boolean } };

export const wordsOf = ({ lines, quote }: Mention) =>
  lines
    .slice(quote.first, quote.last + 1)
    .map((line) => line.text)
    .join(" ");

/** Both sides are set in one size, so neither looks more important. Long words make it the smaller one. */
export const areLong = (sentence: string, mentions: Mention[]) => [sentence, ...mentions.map(wordsOf)].some((words) => words.length > 140);

/** Which mention is next to the later words. Starts with the one that answers best. */
export function usePicked(mentions: Mention[]): [number, (index: number) => void] {
  const [picked, pick] = useState<number | null>(null);
  const main = Math.max(0, mentions.findIndex((mention) => mention.quote.main));
  return [picked !== null && picked < mentions.length ? picked : main, (index) => mentions[index] && pick(index)];
}

type Props = { mentions: Mention[]; picked: number; sample: boolean; long: boolean; children?: ReactNode };

/** All mentions lie on top of each other and one is seen, so picking another never moves the page. */
export const Then = ({ mentions, picked, sample, long, children }: Props) => (
  <div className="stack">
    {mentions.map((mention, index) => (
      <Side key={`${mention.link}${mention.quote.first}`} kind="then" word="Then" day={publishedDay(mention.publishedAt)} where={mention.show} hidden={index !== picked}>
        <blockquote data-long={long}>{wordsOf(mention)}</blockquote>
        <Source mention={mention} sample={sample} />
        {index === picked && children}
      </Side>
    ))}
  </div>
);

const Source = ({ mention: { episode, hosts, link, quote, lines }, sample }: { mention: Mention; sample: boolean }) => (
  <p className="meta">
    {timecode(lines[quote.first]!.seconds)} in “
    {sample ? (
      episode
    ) : (
      <a href={link} target="_blank" rel="noreferrer">
        {episode}
      </a>
    )}
    ”, {hosts.length ? `host ${hosts.join(" and ")}` : "host not named"}
  </p>
);

/** The quote with a few lines before and after it. */
export function Around({ mention: { lines, quote, show, episode, publishedAt } }: { mention: Mention }) {
  const title = useId();
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    section.current?.scrollIntoView({ block: "nearest" });
  }, []);
  // Sentences of one turn are one paragraph again, except where the quote begins and ends.
  const turns: { speaker: string; seconds: number; text: string; quoted: boolean }[] = [];
  lines.forEach(({ speaker, seconds, text }, index) => {
    const quoted = index >= quote.first && index <= quote.last;
    const turn = turns.at(-1);
    if (turn?.speaker === speaker && turn.quoted === quoted) turn.text += ` ${text}`;
    else turns.push({ speaker, seconds, text, quoted });
  });
  return (
    <section ref={section} className="sheet around" aria-labelledby={title}>
      <h2 id={title}>The lines around it</h2>
      <p className="meta">
        {show}, “{episode}”, {publishedDay(publishedAt)}. Machine transcript, may contain errors.
      </p>
      <ol>
        {turns.map((turn, index) => (
          <li key={index} data-quoted={turn.quoted}>
            <span className="meta">{timecode(turn.seconds)}</span>
            <span className="meta">{turn.speaker}</span>
            <p className="words">{turn.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Whether there is anything to read besides the quote itself. */
export const hasAround = ({ lines, quote }: Mention) => lines.length > quote.last - quote.first + 1;
