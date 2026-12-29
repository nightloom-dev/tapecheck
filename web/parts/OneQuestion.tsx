import { publishedDay, readersDay, timeBetween } from "../../core/dates";
import { SAMPLE_ANSWER, SAMPLE_INTERVIEW, SAMPLE_PEOPLE, SAMPLE_SENTENCE } from "../../core/sample";
import { wordsOf } from "./mention";

/** Every answer of the sample under each other, oldest first. */
export function OneQuestion({ saidAt }: { saidAt: number }) {
  const rows = [
    ...SAMPLE_ANSWER.map((mention) => ({ words: wordsOf(mention), day: publishedDay(mention.publishedAt), when: `${timeBetween(mention.publishedAt, saidAt)} earlier`, show: mention.show })),
    { words: SAMPLE_SENTENCE, day: readersDay(saidAt), when: "Now", show: SAMPLE_INTERVIEW.show },
  ];
  return (
    <section id="years" className="band years" aria-labelledby="years-title">
      <h2 id="years-title">One question, nine years of answers</h2>
      <p>{SAMPLE_PEOPLE[0]!.name} on ads in her app. An invented founder, on invented shows.</p>
      <ol>
        {rows.map(({ words, day, when, show }) => (
          <li key={day}>
            <b className="year" aria-hidden="true">
              {day.slice(-4)}
            </b>
            <blockquote>{words}</blockquote>
            <p>
              <b>{when}</b>
              <span className="meta">
                {day}, {show}
              </span>
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}
