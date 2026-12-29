import type { ReactNode } from "react";

type Props = {
  kind: "then" | "now";
  /** "Then", "Now" or "Later". */
  word: string;
  /** "14 Mar 2021", or nothing while no earlier words are open. */
  day?: string;
  /** The show. */
  where?: string;
  hidden?: boolean;
  children: ReactNode;
};

/** Half of the recorder: a printed field with the year, and the words under it. Then and now differ by word, year, place and
 *  picture, so the colour never has to say it alone. */
export function Side({ kind, word, day, where, hidden, children }: Props) {
  const cut = day?.lastIndexOf(" ");
  return (
    <article className={`side ${kind}`} hidden={hidden}>
      <div className="bay">
        <div className="stamp">
          <h2 aria-label={day ? `${word} ${day}` : word}>{word}</h2>
          {day ? <b aria-hidden="true">{day.slice(cut! + 1)}</b> : <b className="range">Earlier words</b>}
          {day && <p>{[day.slice(0, cut), where].filter(Boolean).join(", ")}</p>}
        </div>
        <i className="pic" aria-hidden="true" />
      </div>
      <div className="slip">{children}</div>
    </article>
  );
}
