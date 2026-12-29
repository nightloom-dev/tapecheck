import { useMutation } from "convex/react";
import { type ReactNode, useId, useState } from "react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { publishedDay, timeBetween, timecode } from "../../core/dates";
import { isAudioFile, linkAtMoment } from "../../core/links";
import type { Excerpt } from "../../core/quotes";
import { visitorKey } from "../visitor";
import { useTask } from "./useTask";

/** An earlier moment as the server returns it: a few lines, some of which are the quote. The original is null when it was
 *  not found, and missing while nobody has asked for it. An example on the first screen belongs to no check. */
export type Mention = Omit<Excerpt, "episodeId"> & { check?: Id<"checks">; original?: string | null; quote: { first: number; last: number; main: boolean } };

export const wordsOf = ({ lines, quote }: Mention) =>
  lines
    .slice(quote.first, quote.last + 1)
    .map((line) => line.text)
    .join(" ");

/** Both sides are set in one size, so neither looks more important. Long words make it the smaller one. */
export const areShort = (sentence: string, mentions: Mention[]) => [sentence, ...mentions.map(wordsOf)].every((words) => words.length <= 140);

/** Which mention is next to the later words. Starts with the one that answers best. */
export function usePicked(mentions: Mention[]): [number, (index: number) => void] {
  const [picked, pick] = useState<number | null>(null);
  const main = Math.max(0, mentions.findIndex((mention) => mention.quote.main));
  return [picked !== null && picked < mentions.length ? picked : main, (index) => mentions[index] && pick(index)];
}

/** At the ends a button stays where it is and does nothing: a disabled one would drop the keyboard focus. */
export function Steps({ picked, pick, count }: { picked: number; pick: (index: number) => void; count: number }) {
  if (count < 2) return null;
  return (
    <div className="steps" role="group" aria-label="Earlier mentions">
      <button className="btn" onClick={() => pick(picked - 1)} aria-disabled={picked === 0} aria-label="Previous mention">
        <Arrow left />
      </button>
      <span aria-live="polite">
        {picked + 1} of {count}
      </span>
      <button className="btn" onClick={() => pick(picked + 1)} aria-disabled={picked === count - 1} aria-label="Next mention">
        <Arrow />
      </button>
    </div>
  );
}

const Arrow = ({ left }: { left?: boolean }) => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <path d={left ? "M10 3 5 8l5 5" : "m6 3 5 5-5 5"} />
  </svg>
);

/** All mentions lie on top of each other and one is seen, so picking another never moves the page. The steps stay outside of
 *  them: a button inside would vanish under the finger, and take the keyboard focus with it. */
export function Then({ mentions, picked, saidAt, sample, big, steps }: { mentions: Mention[]; picked: number; saidAt: number; sample: boolean; big: boolean; steps: ReactNode }) {
  return (
    <div className="stack">
      {steps}
      {mentions.map((mention, index) => (
        <article key={`${mention.link}${mention.quote.first}`} className="side then" hidden={index !== picked}>
          <header>
            <h2>
              <span className="mute">Then</span> <time dateTime={new Date(mention.publishedAt).toISOString()}>{publishedDay(mention.publishedAt)}</time>
            </h2>
          </header>
          <p className="gap">{timeBetween(mention.publishedAt, saidAt)} earlier</p>
          <blockquote className={big ? "words big" : "words"}>{wordsOf(mention)}</blockquote>
          {/* The key stops the sound when another mention is picked. */}
          <Source key={index === picked ? "seen" : "hidden"} mention={mention} sample={sample} />
          <Around mention={mention} />
        </article>
      ))}
    </div>
  );
}

const focus = (element: HTMLElement | null) => element?.focus();

function Source({ mention, sample }: { mention: Mention; sample: boolean }) {
  const { check, show, episode, hosts, original, link, quote, lines } = mention;
  const { seconds } = lines[quote.first]!;
  const at = timecode(seconds);
  const askOriginal = useMutation(api.checks.checks.askOriginal);
  const { problem, run } = useTask();
  const [wanted, setWanted] = useState(false);
  const finding = wanted && !problem;
  const find = () => {
    if (finding) return;
    setWanted(true);
    void run(() => askOriginal({ visitorKey, check: check! }));
  };
  return (
    <div className="source">
      <p>
        <b>{show}</b>
        <span className="mute">
          “{sample ? episode : <a href={link} target="_blank" rel="noreferrer">{episode}</a>}”
        </span>
        <span className="mute">{hosts.length ? `Host ${hosts.join(" and ")}` : "Host not named"}</span>
      </p>
      {sample ? (
        <p className="mute">Invented show, nothing to play. It is said at {at}.</p>
      ) : check && quote.main && original === undefined ? (
        <div>
          <button className="btn" onClick={find} aria-disabled={finding}>
            {finding ? "Finding the episode…" : `Listen at ${at}`}
          </button>
          <p role="alert">{problem}</p>
        </div>
      ) : original && isAudioFile(original) ? (
        <Player url={linkAtMoment(original, seconds)} at={at} open={wanted} />
      ) : (
        <a className="btn" ref={wanted ? focus : undefined} href={original ? linkAtMoment(original, seconds) : link} target="_blank" rel="noreferrer">
          {original ? `Open the episode at ${at}` : `Open at ${at} in the podcast archive`}
        </a>
      )}
    </div>
  );
}

/** Plays the publisher's own file from the publisher's address. */
function Player({ url, at, open }: { url: string; at: string; open: boolean }) {
  const [state, setState] = useState<"closed" | "open" | "failed">(open ? "open" : "closed");
  if (state === "closed")
    return (
      <button className="btn" onClick={() => setState("open")}>
        Listen at {at}
      </button>
    );
  if (state === "failed")
    return (
      <p role="status">
        It does not play here.{" "}
        <a href={url} target="_blank" rel="noreferrer">
          Open the audio file
        </a>{" "}
        and go to {at}.
      </p>
    );
  return <audio ref={focus} src={url} controls autoPlay aria-label={`The original episode, from ${at}`} onError={() => setState("failed")} />;
}

function Around({ mention: { lines, quote } }: { mention: Mention }) {
  const title = useId();
  if (lines.length === quote.last - quote.first + 1) return null;
  // Sentences of one turn are one paragraph again, except where the quote begins and ends.
  const turns: { speaker: string; seconds: number; text: string; quoted: boolean }[] = [];
  lines.forEach(({ speaker, seconds, text }, index) => {
    const quoted = index >= quote.first && index <= quote.last;
    const turn = turns.at(-1);
    if (turn?.speaker === speaker && turn.quoted === quoted) turn.text += ` ${text}`;
    else turns.push({ speaker, seconds, text, quoted });
  });
  return (
    <details>
      <summary id={title}>Read the lines around it</summary>
      <ol className="around" aria-labelledby={title}>
        {turns.map((turn, index) => (
          <li key={index} data-quoted={turn.quoted}>
            <p className="small mute">
              {turn.speaker}, {timecode(turn.seconds)}
            </p>
            <p className="words">{turn.text}</p>
          </li>
        ))}
      </ol>
    </details>
  );
}
