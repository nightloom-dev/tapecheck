import { useMutation } from "convex/react";
import { type ChangeEvent, type FormEvent, useId } from "react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { dayToType, dayTyped } from "../../core/dates";
import { NOBODY } from "../../core/turns";
import { visitorKey } from "../visitor";
import { labelOf, type Picked, type Recording, voice } from "./recording";
import { useTask } from "./useTask";

const SOMEONE_ELSE = "someone else";

const useVoice = (picked: Picked) => {
  const setVoice = useMutation(api.listening.lines.setVoice);
  const { problem, run } = useTask();
  const say = (label: string, then?: () => void) =>
    run(async () => {
      await setVoice({ visitorKey, line: picked.line._id, statement: picked.statement?._id, label: label === SOMEONE_ELSE ? undefined : label });
      then?.();
    });
  return { problem, say };
};

/** Voices get mixed up, and nobody may be given the words of another person. */
export function SaidBy({ row, picked }: { row: Recording; picked: Picked }) {
  const { problem, say } = useVoice(picked);
  return (
    <label className="said meta">
      Said by
      <select className="field" value={labelOf(picked)} onChange={({ currentTarget }) => void say(currentTarget.value)}>
        {row.speakers.map(({ label }) => (
          <option key={label} value={label}>
            {voice(row, label)}
          </option>
        ))}
        <option value={SOMEONE_ELSE}>Someone else</option>
      </select>
      <span role="alert">{problem}</span>
    </label>
  );
}

export function WhoSaidIt({ row, picked, start }: { row: Recording; picked: Picked; start: (picked: Picked) => void }) {
  const heard = labelOf(picked);
  const { problem, say } = useVoice(picked);
  const likely = picked.statement?.fits;
  return (
    <div className="state">
      <h3>Who said this?</h3>
      <p>{heard === NOBODY ? "It was too short to recognise the voice." : `It was heard as ${voice(row, heard)}, but the words fit ${voice(row, likely!)} better.`}</p>
      <div className="acts">
        {row.speakers
          .toSorted((a, b) => Number(b.label === likely) - Number(a.label === likely))
          .map(({ label, name }) => (
            <button key={label} className="push" onClick={() => void say(label, () => name && start(picked))}>
              {voice(row, label)}
            </button>
          ))}
        <button className="push" onClick={() => void say(SOMEONE_ELSE)}>
          Someone else
        </button>
      </div>
      <p role="alert">{problem}</p>
    </div>
  );
}

/** Most interviews play on the day they are checked, but not all of them. */
export function RecordedOn({ row }: { row: Recording }) {
  const setDate = useMutation(api.listening.recordings.setDate);
  const { problem, run } = useTask();
  const id = useId();
  const change = ({ currentTarget: { value, validity } }: ChangeEvent<HTMLInputElement>) => {
    if (validity.valid) void run(() => setDate({ visitorKey, recording: row._id, saidAt: dayTyped(value) }));
  };
  return (
    <div className="name">
      <label htmlFor={id}>
        Recorded on <span className="meta">(change it for an older interview)</span>
      </label>
      <input className="field" id={id} type="date" defaultValue={dayToType(row.saidAt)} min="1950-01-01" max={dayToType(Date.now())} required onChange={change} />
      <p role="alert">{problem}</p>
    </div>
  );
}

type NameProps = { recording: Id<"recordings">; speaker: Recording["speakers"][number]; action: string; then?: () => void };

export function NameForm({ recording, speaker, action, then }: NameProps) {
  const nameSpeaker = useMutation(api.listening.recordings.nameSpeaker);
  const { busy, problem, run } = useTask();
  const id = useId();
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name"));
    const panel = event.currentTarget.closest<HTMLElement>(".rig");
    void run(async () => {
      await nameSpeaker({ visitorKey, recording, label: speaker.label, name });
      if (!then) return;
      then();
      panel?.focus(); // The form is about to go away with the focus in it.
    });
  };
  return (
    <form className="name" onSubmit={submit}>
      <label htmlFor={id}>
        Voice {speaker.label}
        {!speaker.name && speaker.suggested && <span className="meta"> (we think this is {speaker.suggested})</span>}
      </label>
      <input className="field" id={id} name="name" defaultValue={speaker.name ?? speaker.suggested} placeholder="First and last name" required minLength={3} maxLength={80} autoComplete="off" />
      <button className={then ? "push main" : "push"} disabled={busy}>
        {action}
      </button>
      <p role="alert">{problem}</p>
    </form>
  );
}
