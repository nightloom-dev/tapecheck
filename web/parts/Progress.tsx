import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import type { ReactNode } from "react";
import { api } from "../../convex/_generated/api";
import { visitorKey } from "../visitor";
import { ChecksLeft } from "./ChecksLeft";
import { SentenceForm } from "./SentenceForm";
import { useTask } from "./useTask";

export type OpenCheck = FunctionReturnType<typeof api.checks.checks.open>;

const FAILED = {
  archive: ["The search did not answer", "Podcast search is not available right now. Try again in a minute."],
  reading: ["The search stopped before the end", "Earlier podcasts were found, but reading them failed. Try again in a minute."],
  unanswered: ["Nobody was picked", "Several people have this name and none was chosen, so the check stopped."],
} as const;

/** Why there is no answer, and what helps. */
function explainEnd({ stage, failure, name, person, sample, rejected, excerptsRead }: OpenCheck): readonly [string, ReactNode] {
  if (failure === "person" && rejected?.length) return [`No other ${name} in podcasts`, "Use the full name they appear under in podcasts."];
  if (failure === "person")
    return [`No podcasts with ${name}`, sample ? "This sample only has earlier interviews with Dana Whitlock. Try one of the sentences she says." : "Check the spelling, or use the name they appear under in podcasts."];
  if (failure === "credits") return ["The search could not run", <ChecksLeft />];
  if (stage === "failed") return FAILED[failure ?? "archive"];
  const read = excerptsRead ? `We read ${excerptsRead === 1 ? "1 excerpt" : `${excerptsRead} excerpts`} with ${person?.name ?? name}. None was about this.` : `We found no earlier words by ${person?.name ?? name} about this.`;
  return ["Nothing earlier found", `${read} There may be podcasts we do not have.`];
}

const working = (check: OpenCheck) => ["finding", "searching", "reading"].indexOf(check.stage);

/** The strip above a check that has no answer. */
export const headline = (check: OpenCheck) => (working(check) >= 0 ? "Looking for earlier words" : check.stage === "asking" ? "One question first" : "No earlier words to show");

/** Everything a check can be before it has an answer: working, asking, empty or stopped. `retry` replaces the form that
 *  starts over with other words. */
export function Progress({ check, retry }: { check: OpenCheck; retry?: ReactNode }) {
  if (check.stage === "asking") return <Which check={check} />;
  if (check.stage === "nothing" || check.stage === "failed") {
    const [title, advice] = explainEnd(check);
    return (
      <div className="state">
        <h3>{title}</h3>
        <p>{advice}</p>
        {retry}
        {!check.sample && !retry && check.failure !== "credits" && <SentenceForm key={check._id} name={check.name} sentence={check.sentence} saidAt={check.saidAt} action="Check again" />}
      </div>
    );
  }
  return (
    <div className="state" role="status">
      <Stages now={working(check)} notes={[check.person ? `${check.person.name}, ${check.person.about}` : check.name, check.excerptsRead ? `${check.excerptsRead} excerpts` : ""]} />
      <p className="meta">This usually takes under half a minute.</p>
    </div>
  );
}

/** The three steps of a check, and what each one has found so far. */
export const Stages = ({ now, notes }: { now: number; notes: string[] }) => (
  <ol className="stages">
    {["Find the person", "Search earlier podcasts", "Read what they said"].map((step, index) => (
      <li key={step} data-step={index < now ? "done" : index === now ? "now" : "next"}>
        <b>{step}</b>
        {index <= now && notes[index] && <span className="meta">{notes[index]}</span>}
      </li>
    ))}
  </ol>
);

function Which({ check }: { check: OpenCheck }) {
  const choose = useMutation(api.checks.checks.choosePerson);
  const { busy, problem, run } = useTask();
  return (
    <div className="state">
      <h3>Which {check.name}?</h3>
      <p>Several people have this name. Pick the one you mean.</p>
      <ul className="people">
        {check.candidates?.map((person) => (
          <li key={person.slug}>
            <button disabled={busy} onClick={() => run(() => choose({ visitorKey, check: check._id, slug: person.slug }))}>
              <b>{person.name}</b>
              <span className="meta">{person.about}</span>
            </button>
          </li>
        ))}
      </ul>
      <p role="alert">{problem}</p>
      <details>
        <summary>None of them</summary>
        <SentenceForm name={check.name} sentence={check.sentence} saidAt={check.saidAt} action="Check again" />
      </details>
    </div>
  );
}
