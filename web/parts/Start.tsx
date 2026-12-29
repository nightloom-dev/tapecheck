import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Source } from "../audio/sound";
import { visitorKey } from "../visitor";
import { Cap } from "./icons";
import { Mine } from "./Mine";
import { SentenceForm } from "./SentenceForm";
import { WAYS } from "./ways";

const canShareTab = "getDisplayMedia" in (navigator.mediaDevices ?? {});

type Props = { listen: (source: Source, file?: File) => void; busy: boolean; problem: string };

/** The way in with your own interview or your own sentence, and what this browser checked today. */
export function Start({ listen, busy, problem }: Props) {
  const recordings = useQuery(api.listening.recordings.mine, { visitorKey });
  const checks = useQuery(api.checks.checks.mine, { visitorKey });
  return (
    <section id="start" className="band start" aria-labelledby="start-title">
      <h2 id="start-title">Start a check</h2>
      <section aria-labelledby="listen">
        <h3 id="listen">You are listening to an interview</h3>
        <p>The words appear as people talk. Press Check beside any sentence.</p>
        <ul className="plate ways">
          {WAYS.map(({ source, icon, name, about }) => (
            <li key={source}>
              {source === "file" ? (
                <label className="key">
                  <Cap icon={icon} name={name} />
                  <input className="unseen" type="file" accept="audio/*,video/*" disabled={busy} onChange={(event) => event.target.files?.[0] && listen("file", event.target.files[0])} />
                </label>
              ) : (
                <button className="key" onClick={() => listen(source)} disabled={busy || (source === "tab" && !canShareTab)}>
                  <Cap icon={icon} name={name} />
                </button>
              )}
              <p>{source === "tab" && !canShareTab ? "Works in a browser on a computer." : about}</p>
            </li>
          ))}
        </ul>
        <p role="alert">{problem}</p>
        <p className="small">Up to 20 minutes at a time. Sound goes from your browser to AssemblyAI for transcription. We do not store it.</p>
      </section>
      <section aria-labelledby="type">
        <h3 id="type">You remember a sentence</h3>
        <p>TapeCheck looks for what the same person said about it earlier.</p>
        <div className="blank">
          <SentenceForm />
        </div>
      </section>
      <Mine recordings={recordings ?? []} checks={checks ?? []} />
    </section>
  );
}
