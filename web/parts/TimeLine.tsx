import type { CSSProperties } from "react";
import { useId } from "react";
import { nowOrLater, publishedDay, readersDay, timeBetween } from "../../core/dates";
import { timeline } from "../../core/timeline";
import { type Mention, wordsOf } from "./mention";
import { mentionsFound } from "./messages";

const place = (at: number) => ({ "--at": at }) as CSSProperties;

/** Every mention is one row, and the whole row picks it. Rows are radio buttons, so the arrow keys work too. */
export function TimeLine({ mentions, picked, pick, saidAt, sentence, from }: { mentions: Mention[]; picked: number; pick: (index: number) => void; saidAt: number; sentence: string; from: string }) {
  const name = useId();
  const { ticks, at } = timeline(Math.min(...mentions.map((mention) => mention.publishedAt)), saidAt);
  const count = mentions.length;
  return (
    <section className="time" aria-labelledby={`${name}title`}>
      <header>
        <h2 id={`${name}title`}>{mentionsFound(count)}</h2>
        <p className="mute">{count === 1 ? "There may be more: not every podcast is in the archive." : "AI chose which one opens first. Pick any row to compare it."}</p>
        <ol className="scale" data-many={ticks.length > 5} aria-hidden="true">
          {ticks.map((tick) => (
            <li key={tick.at} style={place(tick.at)}>
              {tick.label}
            </li>
          ))}
        </ol>
      </header>
      <div role="radiogroup" aria-labelledby={`${name}title`}>
        {mentions.map((mention, index) => (
          <label key={`${mention.link}${mention.quote.first}`} className="row">
            <input type="radio" name={name} checked={index === picked} onChange={() => pick(index)} />
            <span className="when">
              <b>{publishedDay(mention.publishedAt)}</b>
              <span className="mute">{timeBetween(mention.publishedAt, saidAt)} earlier</span>
            </span>
            <span className="what">
              <span className="words">{wordsOf(mention)}</span>
              <span className="mute">{mention.show}</span>
            </span>
            <Plot ticks={ticks} at={at(mention.publishedAt)} />
          </label>
        ))}
      </div>
      <div className="row today">
        <span className="when">
          <b>{readersDay(saidAt)}</b>
          <span className="mute">{nowOrLater(saidAt)}</span>
        </span>
        <span className="what">
          <span className="words">{sentence}</span>
          <span className="mute">{from}</span>
        </span>
        <Plot ticks={ticks} at={1} />
      </div>
    </section>
  );
}

const Plot = ({ ticks, at }: { ticks: { at: number }[]; at: number }) => (
  <span className="plot" style={place(at)} aria-hidden="true">
    {ticks.map((tick) => (
      <i key={tick.at} style={place(tick.at)} />
    ))}
    <span className="mark" />
  </span>
);
