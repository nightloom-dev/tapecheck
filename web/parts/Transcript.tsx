import { type ReactNode, useEffect, useRef } from "react";
import { timecode } from "../../core/dates";
import { cutAtSentences } from "../../core/quotes";
import { NOBODY, type Turn } from "../../core/turns";
import { checkName } from "./messages";
import { checkOf, labelOf, type Picked, type Recording, shortVoice, voice } from "./recording";

type Props = {
  row: Recording;
  picked: Picked | null;
  pick: (picked: Picked) => void;
  speaking: Turn | null;
  /** Whether only marked sentences can be checked. */
  marked: boolean;
};

/** Who said what, one line per turn. The button to check a sentence stands right behind it. */
export function Transcript({ row, picked, pick, speaking, marked }: Props) {
  const interviewer = row.lines[0]?.label;
  return (
    <ol className="lines" aria-label="Interview">
      {row.lines.map((line) =>
        cutAtSentences(line.text, row.statements.filter((statement) => statement.line === line._id)).map((piece, index, pieces) => {
          const one: Picked = { line, statement: piece.mark ?? undefined };
          const label = labelOf(one);
          const before = pieces[index - 1];
          const sameVoice = before && labelOf({ line, statement: before.mark ?? undefined }) === label;
          const on = picked?.line._id === line._id && picked.statement?._id === one.statement?._id;
          const check = checkOf(row, one);
          const state = on ? "Open now" : check ? checkName(check) : "Check";
          return (
            <Piece key={`${line._id}${index}`} on={on} state={on ? "open" : check ? "checked" : piece.mark ? "due" : "plain"} first={label === interviewer}>
              <span className="meta">{index ? "" : timecode(line.seconds)}</span>
              <span className="meta who" title={voice(row, label)}>
                {sameVoice ? "" : shortVoice(row, label)}
              </span>
              <p className="words">
                {piece.before}
                {piece.mark && <mark>{piece.mark.sentence}</mark>}
                {piece.after}{" "}
                {(piece.mark || !marked) && (
                  <button className="mk" aria-pressed={on} aria-label={`${state}: ${piece.mark?.sentence ?? line.text}`} onClick={() => pick(one)}>
                    {state}
                  </button>
                )}
              </p>
            </Piece>
          );
        }),
      )}
      {speaking && (
        <li className="speaking">
          <span className="meta">{timecode(speaking.seconds)}</span>
          <span className="meta who">{speaking.label === NOBODY ? "" : shortVoice(row, speaking.label)}</span>
          <p className="words">{speaking.text}</p>
        </li>
      )}
      {!row.lines.length && !speaking && <li className="silent">The first words appear here a few seconds after someone speaks.</li>}
    </ol>
  );
}

type PieceProps = { on: boolean; state: "open" | "checked" | "due" | "plain"; first: boolean; children: ReactNode };

function Piece({ on, state, first, children }: PieceProps) {
  const row = useRef<HTMLLIElement>(null);
  // The next sentence is picked with a key next to the interview, so its line may be out of sight.
  useEffect(() => {
    if (on) row.current?.scrollIntoView({ block: "nearest" });
  }, [on]);
  return (
    <li ref={row} data-state={state} data-first={first}>
      {children}
    </li>
  );
}
