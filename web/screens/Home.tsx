import { useConvex, useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { SAMPLE_ANSWER, SAMPLE_INTERVIEW, SAMPLE_SENTENCE } from "../../core/sample";
import { record } from "../audio/recorder";
import type { Source } from "../audio/sound";
import { Comparison } from "../parts/Comparison";
import { Mine } from "../parts/Mine";
import { SentenceForm } from "../parts/SentenceForm";
import { Foot, Top } from "../parts/Top";
import { useTask } from "../parts/useTask";
import { go } from "../router";
import { visitorKey } from "../visitor";

const TODAY = Date.now();
const canShareTab = "getDisplayMedia" in (navigator.mediaDevices ?? {});
const REMOVAL = "https://github.com/nightloom-dev/tapecheck/issues";

export function Home() {
  const convex = useConvex();
  const startSample = useMutation(api.listening.recordings.startSample);
  const recordings = useQuery(api.listening.recordings.mine, { visitorKey });
  const checks = useQuery(api.checks.checks.mine, { visitorKey });
  const { busy, problem, run } = useTask();
  const listen = (source: Source, file?: File) => run(async () => go(`/listen/${await record(convex, source, file)}`));
  const sample = () => run(async () => go(`/listen/${await startSample({ visitorKey })}`));
  return (
    <>
      <Top>
        <button className="btn" onClick={sample} disabled={busy}>
          Try the sample
        </button>
      </Top>
      <main>
        <div className="title hero">
          <h1>What did they say about it before?</h1>
          <p className="mute">
            Pick a sentence from an interview. TapeCheck finds what the same person said about it in earlier podcasts and puts the two side by side.
          </p>
        </div>
        <div className="pair">
          <section className="side" aria-labelledby="listen">
            <h2 id="listen">Listen to an interview</h2>
            <p className="mute">Words appear as people talk, and sentences you can check get marked.</p>
            <ul className="sources">
              <li>
                <b>Browser tab</b>
                <span className="mute">{canShareTab ? "An interview playing in another tab" : "Works in a browser on a computer"}</span>
                <button className="btn" onClick={() => listen("tab")} disabled={busy || !canShareTab} aria-label="Share a browser tab">
                  Share a tab
                </button>
              </li>
              <li>
                <b>Microphone</b>
                <span className="mute">A podcast, a talk or a TV in the room</span>
                <button className="btn" onClick={() => listen("microphone")} disabled={busy} aria-label="Turn on the microphone">
                  Turn on
                </button>
              </li>
              <li>
                <b>Audio file</b>
                <span className="mute">A recording saved on this device</span>
                <label className="btn">
                  Choose a file
                  <input className="unseen" type="file" accept="audio/*,video/*" disabled={busy} onChange={(event) => event.target.files?.[0] && listen("file", event.target.files[0])} />
                </label>
              </li>
            </ul>
            <p role="alert">{problem}</p>
            <p className="small mute">Up to 20 minutes at a time. Sound goes from your browser to AssemblyAI for transcription. We do not store it.</p>
          </section>
          <section className="side" aria-labelledby="type">
            <h2 id="type">Check one sentence</h2>
            <p className="mute">You already know who said it and what they said.</p>
            <SentenceForm />
          </section>
        </div>
        <Mine recordings={recordings ?? []} checks={checks ?? []} />
        <section aria-labelledby="sample">
          <div className="title">
            <h2 id="sample">What you get: Dana Whitlock on advertising</h2>
            <p className="mute">
              A sample. The people and the shows are invented.{" "}
              <button className="link" onClick={sample} disabled={busy}>
                Open the sample interview
              </button>
            </p>
          </div>
          <Comparison mentions={SAMPLE_ANSWER} sentence={SAMPLE_SENTENCE} saidAt={TODAY} sample from={SAMPLE_INTERVIEW.show}>
            <p>
              <b>{SAMPLE_INTERVIEW.show}</b>
              <span className="mute">“{SAMPLE_INTERVIEW.title}”</span>
              <span className="mute">Host Priya Raman</span>
            </p>
          </Comparison>
        </section>
        <dl className="notes">
          <div>
            <dt>No verdict</dt>
            <dd>There is no score. People learn, and facts change between two dates. You decide what the difference means.</dd>
          </div>
          <div>
            <dt>Listen before you repeat it</dt>
            <dd>We show a few lines of a machine transcript. Every quote links to the podcast it comes from.</dd>
          </div>
          <div>
            <dt>Not everything is on the tape</dt>
            <dd>Some podcasts are missing and some names are misheard. Finding nothing does not mean nothing was said.</dd>
          </div>
          <div>
            <dt>Erased after 24 hours</dt>
            <dd>
              Only this browser can open what you check. For people aged 13 and over. <a href={REMOVAL}>Ask us to remove something</a>
            </dd>
          </div>
        </dl>
      </main>
      <Foot />
    </>
  );
}
