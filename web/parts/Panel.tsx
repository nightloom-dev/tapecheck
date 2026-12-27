import { useMutation, useQuery } from "convex/react";
import { type FormEvent, useId } from "react";
import { timecode } from "../../core/dates";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { to } from "../router";
import { visitorKey } from "../visitor";
import { Steps, Then, usePicked } from "./mention";
import { type OpenCheck, Progress } from "./Progress";
import { checkOf, type Picked, type Recording, voice } from "./recording";
import { TimeLine } from "./TimeLine";
import { useTask } from "./useTask";

type Props = { row: Recording; picked: Picked | null; busy: boolean; problem: string; start: (picked: Picked) => void; close: () => void };

/** Stays next to the interview and shows the picked sentence: who said it, the check, the earlier words. */
export function Panel({ row, picked, busy, problem, start, close }: Props) {
  return (
    <aside className="panel" aria-label="Check">
      {picked ? <Sentence key={picked.statement?._id ?? picked.line._id} {...{ row, picked, busy, problem, start, close }} /> : <Hint row={row} />}
    </aside>
  );
}

function Hint({ row }: { row: Recording }) {
  const count = row.statements.length;
  return (
    <>
      <div className="state">
        <h2>{count ? `${count} ${count === 1 ? "sentence" : "sentences"} to check` : "Nothing marked yet"}</h2>
        <p className="mute">
          {count
            ? "They are underlined in the interview. Press Check next to one, and the earlier words appear here."
            : "Sentences worth checking get underlined a few seconds after they are said. You can check any other line too."}
        </p>
      </div>
      {row.source !== "sample" && row.speakers.length > 0 && (
        <div className="state">
          <h2>Who is speaking</h2>
          <p className="mute">The search needs full names.</p>
          {row.speakers.map((speaker) => (
            <NameForm key={`${speaker.label}${speaker.name}${speaker.suggested}`} recording={row._id} speaker={speaker} action={speaker.name ? "Change" : "Save"} />
          ))}
        </div>
      )}
    </>
  );
}

function Sentence({ row, picked, busy, problem, start, close }: Props & { picked: Picked }) {
  const { line, statement } = picked;
  const known = checkOf(row, picked);
  const check = useQuery(api.checks.checks.open, known ? { visitorKey, check: known._id } : "skip");
  const speaker = row.speakers.find((one) => one.label === line.label);
  const again = (
    <button className="btn first" onClick={() => start(picked)} disabled={busy}>
      Try again
    </button>
  );
  return (
    <>
      <div className="asked">
        <p className="small mute">
          Now, {voice(row, line.label)} at {timecode(line.seconds)}
        </p>
        <button className="link" onClick={close}>
          Close
        </button>
        <blockquote className="words">{statement?.sentence ?? line.text}</blockquote>
      </div>
      {problem && !busy ? (
        <div className="state">
          <p role="alert">{problem}</p>
          {again}
        </div>
      ) : !speaker?.name ? (
        <div className="state">
          <h2>Who is {voice(row, line.label)}?</h2>
          <p className="mute">The search needs a full name. It will be used for this voice in the whole interview.</p>
          {speaker && <NameForm recording={row._id} speaker={speaker} action="Save and check" then={() => start(picked)} />}
        </div>
      ) : check?.stage === "done" ? (
        <Answer check={check} />
      ) : check ? (
        <Progress check={check} retry={check.stage === "failed" && again} />
      ) : null}
    </>
  );
}

function Answer({ check }: { check: OpenCheck }) {
  const [picked, pick] = usePicked(check.quotes);
  return (
    <>
      <Then mentions={check.quotes} picked={picked} saidAt={check.saidAt} sample={check.sample} big={false} steps={<Steps picked={picked} pick={pick} count={check.quotes.length} />} />
      <TimeLine mentions={check.quotes} picked={picked} pick={pick} saidAt={check.saidAt} sentence={check.sentence} from={check.heardIn ?? ""} />
      <div className="state">
        <a {...to(`/check/${check._id}`)}>Open on a full page</a>
      </div>
    </>
  );
}

type NameProps = { recording: Id<"recordings">; speaker: Recording["speakers"][number]; action: string; then?: () => void };

function NameForm({ recording, speaker, action, then }: NameProps) {
  const nameSpeaker = useMutation(api.listening.recordings.nameSpeaker);
  const { busy, problem, run } = useTask();
  const id = useId();
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name"));
    void run(async () => {
      await nameSpeaker({ visitorKey, recording, label: speaker.label, name });
      then?.();
    });
  };
  return (
    <form className="name" onSubmit={submit}>
      <label htmlFor={id}>
        Voice {speaker.label}
        {!speaker.name && speaker.suggested && <span className="mute"> (we think this is {speaker.suggested})</span>}
      </label>
      <input id={id} name="name" defaultValue={speaker.name ?? speaker.suggested} placeholder="First and last name" required minLength={3} maxLength={80} autoComplete="off" />
      <button className="btn" disabled={busy}>
        {action}
      </button>
      <p role="alert">{problem}</p>
    </form>
  );
}
