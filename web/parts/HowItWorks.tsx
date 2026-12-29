import { publishedDay, timecode } from "../../core/dates";
import { SAMPLE_ANSWER, SAMPLE_EXCERPTS, SAMPLE_INTERVIEW, SAMPLE_PEOPLE, SAMPLE_SENTENCE } from "../../core/sample";
import { Cap } from "./icons";
import { mentionsFound } from "./messages";
import { Stages } from "./Progress";

const HEARD = SAMPLE_INTERVIEW.lines.slice(2, 6);
const PERSON = SAMPLE_PEOPLE[0]!;
const firstName = (label: string) => SAMPLE_INTERVIEW.speakers.find((speaker) => speaker.label === label)!.name.split(" ")[0];

/** One sentence of the sample interview, followed from the moment it is said to its answer. */
export function HowItWorks({ sample, busy }: { sample: () => void; busy: boolean }) {
  return (
    <section id="how" className="band how" aria-labelledby="how-title">
      <h2 id="how-title">From one sentence to an earlier one</h2>
      <ol>
        <li>
          <h3>
            <span>1</span> Play an interview
          </h3>
          <p>AssemblyAI writes down who says what while people talk. Claude marks the sentences worth checking.</p>
          <ol className="sheet lines" aria-label="Part of the sample interview">
            {HEARD.map(([seconds, label, text]) => {
              const [before, after] = text.split(SAMPLE_SENTENCE);
              return (
                <li key={seconds} data-state={after === undefined ? "plain" : "due"} data-first={label === "A"}>
                  <span className="meta">{timecode(seconds)}</span>
                  <span className="meta who">{firstName(label)}</span>
                  <p className="words">
                    {before}
                    {after !== undefined && <mark>{SAMPLE_SENTENCE}</mark>}
                    {after}
                  </p>
                </li>
              );
            })}
          </ol>
        </li>
        <li>
          <h3>
            <span>2</span> Pick a sentence
          </h3>
          <p>It searches earlier episodes through Firecrawl. Usually under half a minute.</p>
          <div className="sheet search">
            <Stages now={3} notes={[PERSON.name, `${SAMPLE_EXCERPTS.length} excerpts`, mentionsFound(SAMPLE_ANSWER.length)]} />
          </div>
        </li>
        <li>
          <h3>
            <span>3</span> Compare then and now
          </h3>
          <p>Every answer has its date, show and a link to the episode. There is no verdict: you decide.</p>
          <div className="plate">
            <ul className="stacked">
              {SAMPLE_ANSWER.map((mention) => (
                <li key={mention.publishedAt} data-main={mention.quote.main}>
                  <b>{publishedDay(mention.publishedAt)}</b>
                  <span className="meta">{mention.show}</span>
                </li>
              ))}
            </ul>
            <button className="key main" onClick={sample} disabled={busy}>
              <Cap icon="play" name="Open the sample" note="See this answer" />
            </button>
          </div>
        </li>
      </ol>
    </section>
  );
}
