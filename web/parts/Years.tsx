import type { CSSProperties } from "react";
import { publishedDay, timeBetween } from "../../core/dates";
import { timeline } from "../../core/timeline";
import type { Mention } from "./mention";

const place = (at: number) => ({ "--at": at }) as CSSProperties;

/** The strip on top of the recorder before there is an answer. It keeps the place of the years. */
export const NoYears = ({ children }: { children: string }) => (
  <div className="fader">
    <p className="gap">{children}</p>
  </div>
);

/** From the first mention to the later words. The dots pick a mention with a mouse or a finger, and the dates below the
 *  recorder do the same for everybody, so the dots stay out of the way of a keyboard and a screen reader. */
export function Years({ mentions, picked, pick, saidAt }: { mentions: Mention[]; picked: number; pick?: (index: number) => void; saidAt: number }) {
  const { ticks, at } = timeline(Math.min(...mentions.map((mention) => mention.publishedAt)), saidAt);
  const open = mentions[picked]!;
  return (
    <div className="fader" style={place(at(open.publishedAt))}>
      <p className="gap">{timeBetween(open.publishedAt, saidAt)} earlier</p>
      <div className="groove" aria-hidden="true">
        <ol className="scale" data-many={ticks.length > 5}>
          {ticks.map((tick) => (
            <li key={tick.at} style={place(tick.at)}>
              {tick.label}
            </li>
          ))}
        </ol>
        <span className="span" />
        {mentions.map((mention, index) => (
          <button key={index} className="stop" tabIndex={-1} style={place(at(mention.publishedAt))} title={publishedDay(mention.publishedAt)} onClick={() => pick?.(index)} />
        ))}
        <span className="grip then" />
        <span className="grip now" />
      </div>
    </div>
  );
}
