import { type ReactNode, useState } from "react";
import { nowOrLater, readersDay } from "../../core/dates";
import { Cap } from "./icons";
import { Dates } from "./Dates";
import { Around, areLong, hasAround, type Mention, Then, usePicked } from "./mention";
import { Original } from "./Original";
import { Recorder } from "./Recorder";
import { Side } from "./Side";
import { Years } from "./Years";

type Props = {
  mentions: Mention[];
  sentence: string;
  saidAt: number;
  sample: boolean;
  /** Where the later words come from. */
  from?: string;
  /** Whose earlier words these are. */
  person?: ReactNode;
  /** More keys, after the ones about the picked mention. */
  keys?: ReactNode;
  children?: ReactNode;
};

/** The answer: then and now in the recorder, and every mention by date under it. */
export function Comparison({ mentions, sentence, saidAt, sample, from, person, keys, children }: Props) {
  const [picked, pick] = usePicked(mentions);
  const [reading, setReading] = useState(false);
  const long = areLong(sentence, mentions);
  const mention = mentions[picked]!;
  return (
    <>
      <Recorder
        years={<Years mentions={mentions} picked={picked} pick={pick} saidAt={saidAt} />}
        keys={
          <>
            {/* The key stops the sound when another mention is picked. */}
            {!sample && <Original key={picked} mention={mention} />}
            {hasAround(mention) && (
              <button className={sample ? "key main" : "key"} aria-expanded={reading} onClick={() => setReading(!reading)}>
                <Cap icon="lines" name="Read around it" note="A few lines before and after" />
              </button>
            )}
            {keys}
          </>
        }
      >
        <Then mentions={mentions} picked={picked} sample={sample} long={long}>
          {person}
        </Then>
        <Now sentence={sentence} saidAt={saidAt} from={from} long={long}>
          {children}
        </Now>
      </Recorder>
      {reading && hasAround(mention) && <Around mention={mention} />}
      <Dates mentions={mentions} picked={picked} pick={pick} />
    </>
  );
}

export const Now = ({ sentence, saidAt, from, long, children }: { sentence: string; saidAt: number; from?: string; long: boolean; children?: ReactNode }) => (
  <Side kind="now" word={nowOrLater(saidAt)} day={readersDay(saidAt)} where={from}>
    <blockquote data-long={long}>{sentence}</blockquote>
    {children}
  </Side>
);
