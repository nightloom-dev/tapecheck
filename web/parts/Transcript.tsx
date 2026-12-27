import { type ReactNode, useEffect, useRef } from "react";
import { timecode } from "../../core/dates";
import { cutAtSentences } from "../../core/quotes";
import { NOBODY, type Turn } from "../../core/turns";
import { CHECK_NAMES } from "./messages";
import { checkOf, type Picked, type Recording, voice } from "./recording";

type Props = { row: Recording; picked: Picked | null; pick: (picked: Picked) => void; speaking: Turn | null };

/** Who said what, one line per turn. The button to check a sentence stands right next to it. */
export function Transcript({ row, picked, pick, speaking }: Props) {
  return (
    <ol className="lines" aria-label="Interview">
      {row.lines.map((line) =>
        cutAtSentences(line.text, row.statements.filter((statement) => statement.line === line._id)).map((piece, index) => {
          const one: Picked = { line, statement: piece.mark ?? undefined };
          const on = picked?.line._id === line._id && picked.statement?._id === one.statement?._id;
          const check = checkOf(row, one);
          return (
            <Piece key={`${line._id}${index}`} on={on} marked={!!piece.mark}>
              <span className="small mute">{index ? "" : timecode(line.seconds)}</span>
              <span className="who">{index ? "" : voice(row, line.label)}</span>
              <p className="words">
                {piece.before}
                {piece.mark && <mark>{piece.mark.sentence}</mark>}
                {piece.after}
              </p>
              {line.label !== NOBODY && (
                <button className="btn" aria-pressed={on} aria-label={`${check ? CHECK_NAMES[check.stage] : "Check"}: ${piece.mark?.sentence ?? line.text}`} onClick={() => pick(one)}>
                  {check ? CHECK_NAMES[check.stage] : "Check"}
                </button>
              )}
            </Piece>
          );
        }),
      )}
      {speaking && (
        <li className="speaking">
          <span className="small mute">{timecode(speaking.seconds)}</span>
          <span className="who">{speaking.label === NOBODY ? "" : voice(row, speaking.label)}</span>
          <p className="words">{speaking.text}</p>
        </li>
      )}
      {!row.lines.length && !speaking && <li className="speaking mute">The first words appear here a few seconds after someone speaks.</li>}
    </ol>
  );
}

function Piece({ on, marked, children }: { on: boolean; marked: boolean; children: ReactNode }) {
  const row = useRef<HTMLLIElement>(null);
  // Coming back from a full check, the picked line may be far down.
  useEffect(() => {
    if (on) row.current?.scrollIntoView({ block: "nearest" });
  }, [on]);
  return (
    <li ref={row} data-on={on} data-marked={marked}>
      {children}
    </li>
  );
}
