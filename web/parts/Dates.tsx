import { useId } from "react";
import { publishedDay } from "../../core/dates";
import { type Mention, wordsOf } from "./mention";
import { mentionsFound } from "./messages";

/** Every mention is a card, and the whole card picks it. They are radio buttons, so the arrow keys work too. */
export function Dates({ mentions, picked, pick }: { mentions: Mention[]; picked: number; pick: (index: number) => void }) {
  const name = useId();
  const count = mentions.length;
  return (
    <section className="tapes" aria-labelledby={`${name}title`}>
      <header>
        <h2 id={`${name}title`}>{mentionsFound(count)}</h2>
        <p className="small">{count === 1 ? "There may be more: not every podcast is in the archive." : "AI chose which opens first. Pick any date."}</p>
      </header>
      <div className="tray" role="radiogroup" aria-labelledby={`${name}title`} data-count={count}>
        {mentions.map((mention, index) => (
          <label key={`${mention.link}${mention.quote.first}`} className="slotted">
            <input className="unseen" type="radio" name={name} checked={index === picked} onChange={() => pick(index)} />
            <b>{publishedDay(mention.publishedAt)}</b>
            <span className="meta">{index === picked ? "Open now" : mention.show}</span>
            <span className="words">{wordsOf(mention)}</span>
          </label>
        ))}
      </div>
    </section>
  );
}
