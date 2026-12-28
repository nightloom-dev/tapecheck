import type { ReactNode } from "react";
import { timecode } from "../../core/dates";
import { SAMPLE_ANSWER, SAMPLE_EXCERPTS, SAMPLE_INTERVIEW, SAMPLE_PEOPLE, SAMPLE_SENTENCE } from "../../core/sample";
import { Comparison } from "./Comparison";
import { mentionsFound } from "./messages";
import { Stages } from "./Progress";

const MARKED = [SAMPLE_SENTENCE, "Sponsored shelves pay for free delivery."];
const HEARD = SAMPLE_INTERVIEW.lines.slice(2, 6);
const PERSON = SAMPLE_PEOPLE[0]!;
const nameOf = (label: string) => SAMPLE_INTERVIEW.speakers.find((speaker) => speaker.label === label)!.name;

/** One sentence of the sample interview, followed from the moment it is said to its answer. */
export function HowItWorks({ saidAt, children }: { saidAt: number; children: ReactNode }) {
  const [askedAt] = HEARD.find(([, , text]) => text.includes(SAMPLE_SENTENCE))!;
  return (
    <section id="how" className="block" aria-labelledby="how-title">
      <header className="title">
        <h2 id="how-title">How it works</h2>
        <p className="mute">{children}</p>
      </header>
      <ol>
        <li className="pair step">
          <Words number={1} title="Play an interview">
            Share a browser tab, turn on the microphone or choose a file. AssemblyAI writes down who says what, and Claude underlines the sentences worth checking.
          </Words>
          <ol className="lines still" aria-label="Part of the sample interview">
            {HEARD.map(([seconds, label, text]) => {
              const mark = MARKED.find((sentence) => text.includes(sentence));
              const [before, after] = mark ? text.split(mark) : [text];
              return (
                <li key={seconds} data-marked={!!mark}>
                  <span className="small mute">{timecode(seconds)}</span>
                  <span className="who">{nameOf(label)}</span>
                  <p className="words">
                    {before}
                    {mark && <mark>{mark}</mark>}
                    {after}
                  </p>
                </li>
              );
            })}
          </ol>
        </li>
        <li className="pair step">
          <Words number={2} title="Pick a sentence">
            TapeCheck finds the person in a podcast archive, searches their earlier episodes through Firecrawl and reads what they said about the same thing. It usually takes under half a minute.
          </Words>
          <div>
            <div className="asked">
              <p className="small mute">
                {PERSON.name} at {timecode(askedAt)}
              </p>
              <blockquote className="words">{SAMPLE_SENTENCE}</blockquote>
            </div>
            <div className="state">
              <Stages now={3} notes={[`${PERSON.name}, ${PERSON.about}`, `${SAMPLE_EXCERPTS.length} excerpts`, mentionsFound(SAMPLE_ANSWER.length)]} />
            </div>
          </div>
        </li>
        <li>
          <div className="title step">
            <Words number={3} title="Compare then and now" />
            <p>The earlier words stand next to the later ones, with the date, the show and a link to the episode. There is no verdict: you decide what the difference means.</p>
          </div>
          <Comparison mentions={SAMPLE_ANSWER} sentence={SAMPLE_SENTENCE} saidAt={saidAt} sample from={SAMPLE_INTERVIEW.show}>
            <SampleSource />
          </Comparison>
        </li>
      </ol>
    </section>
  );
}

const Words = ({ number, title, children }: { number: number; title: string; children?: ReactNode }) => (
  <div className="side">
    <h3>
      <span className="mute">{number}</span> {title}
    </h3>
    {children && <p>{children}</p>}
  </div>
);

/** Where the later words of the sample come from. */
export const SampleSource = () => (
  <p>
    <b>{SAMPLE_INTERVIEW.show}</b>
    <span className="mute">“{SAMPLE_INTERVIEW.title}”</span>
    <span className="mute">Host {nameOf("A")}</span>
  </p>
);
