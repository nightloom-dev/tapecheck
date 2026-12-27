import type { ReactNode } from "react";
import { nowOrLater, readersDay } from "../../core/dates";
import { areShort, type Mention, Steps, Then, usePicked } from "./mention";
import { TimeLine } from "./TimeLine";

type Props = {
  mentions: Mention[];
  sentence: string;
  saidAt: number;
  sample: boolean;
  /** Where the later words come from, in one line. */
  from: string;
  children?: ReactNode;
};

/** The answer first: then and now, side by side. Under it, every mention on the time line. */
export function Comparison({ mentions, sentence, saidAt, sample, from, children }: Props) {
  const [picked, pick] = usePicked(mentions);
  const big = areShort(sentence, mentions);
  return (
    <>
      <section className="pair" aria-label="Then and now">
        <Then mentions={mentions} picked={picked} saidAt={saidAt} sample={sample} big={big} steps={<Steps picked={picked} pick={pick} count={mentions.length} />} />
        <Now sentence={sentence} saidAt={saidAt} big={big}>
          {children}
        </Now>
      </section>
      <TimeLine mentions={mentions} picked={picked} pick={pick} saidAt={saidAt} sentence={sentence} from={from} />
    </>
  );
}

export function Now({ sentence, saidAt, big, children }: { sentence: string; saidAt: number; big: boolean; children?: ReactNode }) {
  return (
    <article className="side now">
      <header>
        <h2>
          <span className="mute">{nowOrLater(saidAt)}</span> <time dateTime={new Date(saidAt).toISOString()}>{readersDay(saidAt)}</time>
        </h2>
      </header>
      <blockquote className={big ? "words big" : "words"}>{sentence}</blockquote>
      <div className="source">{children}</div>
    </article>
  );
}
