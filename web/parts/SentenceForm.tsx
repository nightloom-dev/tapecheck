import { useMutation } from "convex/react";
import { type FormEvent, useId } from "react";
import { api } from "../../convex/_generated/api";
import { go } from "../router";
import { visitorKey } from "../visitor";
import { useTask } from "./useTask";

/** A name and a sentence. Also used to correct them after a check that found nothing. */
export function SentenceForm({ name = "", sentence = "", action = "Check the tape" }: { name?: string; sentence?: string; action?: string }) {
  const check = useMutation(api.checks.checks.checkSentence);
  const { busy, problem, run } = useTask();
  const id = useId();
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void run(async () => go(`/check/${await check({ visitorKey, name: String(form.get("name")), sentence: String(form.get("sentence")) })}`));
  };
  return (
    <form className="ask" onSubmit={submit}>
      <label htmlFor={`${id}name`}>Who said it</label>
      <input id={`${id}name`} name="name" defaultValue={name} placeholder="First and last name" required minLength={3} maxLength={80} autoComplete="off" />
      <label htmlFor={`${id}sentence`}>What they said</label>
      <textarea id={`${id}sentence`} name="sentence" defaultValue={sentence} placeholder="One sentence, as you remember it" required minLength={3} maxLength={600} rows={2} />
      <div className="acts">
        <button className="btn first" disabled={busy}>
          {action}
        </button>
        <p role="alert">{problem}</p>
      </div>
    </form>
  );
}
