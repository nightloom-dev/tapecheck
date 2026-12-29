import { useMutation } from "convex/react";
import { type FormEvent, useId } from "react";
import { dayToType, dayTyped } from "../../core/dates";
import { api } from "../../convex/_generated/api";
import { go } from "../router";
import { visitorKey } from "../visitor";
import { ChecksLeft, useBudget } from "./ChecksLeft";
import { useTask } from "./useTask";

/** A name, a sentence and its day. Also used to correct them after a check that found nothing. */
export function SentenceForm({ name = "", sentence = "", saidAt = Date.now(), action = "Check the sentence" }: { name?: string; sentence?: string; saidAt?: number; action?: string }) {
  const check = useMutation(api.checks.checks.checkSentence);
  const budget = useBudget();
  const { busy, problem, run } = useTask();
  const id = useId();
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const day = String(form.get("day"));
    const asked = { visitorKey, name: String(form.get("name")), sentence: String(form.get("sentence")), saidAt: day === dayToType(Date.now()) ? undefined : dayTyped(day) };
    void run(async () => go(`/check/${await check(asked)}`));
  };
  return (
    <form className="ask" onSubmit={submit}>
      <label htmlFor={`${id}name`}>Who said it</label>
      <input className="field" id={`${id}name`} name="name" defaultValue={name} placeholder="First and last name" required minLength={3} maxLength={80} autoComplete="off" />
      <label htmlFor={`${id}sentence`}>What they said</label>
      <textarea className="field" id={`${id}sentence`} name="sentence" defaultValue={sentence} placeholder="One sentence, as you remember it" required minLength={3} maxLength={600} rows={2} />
      <label htmlFor={`${id}day`}>When</label>
      <input className="field" id={`${id}day`} name="day" type="date" defaultValue={dayToType(saidAt)} min="1950-01-01" max={dayToType(Date.now())} required />
      <div className="acts">
        <button className="push main" disabled={busy || budget?.left === 0}>
          {action}
        </button>
        <p role="alert">{problem}</p>
        {!problem && (
          <p>
            <ChecksLeft />
          </p>
        )}
      </div>
    </form>
  );
}
