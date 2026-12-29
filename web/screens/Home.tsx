import { useConvex, useMutation, useQuery } from "convex/react";
import { useEffect } from "react";
import { api } from "../../convex/_generated/api";
import { SAMPLE_GLANCE } from "../../core/sample";
import { record } from "../audio/recorder";
import type { Source } from "../audio/sound";
import { ChecksLeft } from "../parts/ChecksLeft";
import { Now } from "../parts/Comparison";
import { HowItWorks, SampleSource } from "../parts/HowItWorks";
import { Then } from "../parts/mention";
import { Mine } from "../parts/Mine";
import { SentenceForm } from "../parts/SentenceForm";
import { Foot, Top } from "../parts/Top";
import { useTask } from "../parts/useTask";
import { go } from "../router";
import { visitorKey } from "../visitor";

const TODAY = Date.now();
const canShareTab = "getDisplayMedia" in (navigator.mediaDevices ?? {});
const REMOVAL = "https://github.com/nightloom-dev/tapecheck/issues";

/** One block after another: the idea with an answer next to it, how it is found, what to keep in mind, and where to start. */
export function Home() {
  const startSample = useMutation(api.listening.recordings.startSample);
  const { busy, problem, run } = useTask();
  const sample = () => run(async () => go(`/listen/${await startSample({ visitorKey })}`));
  // The browser looks for the block in the address before the page is drawn.
  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
  }, []);
  return (
    <>
      <Top>
        <a href="#how">How it works</a>
        <a href="#limits">Good to know</a>
        <a className="btn" href="#start">
          Start a check
        </a>
      </Top>
      <main className="landing">
        <div className="pair hero">
          <div className="pitch">
            <h1>What did they say about it before?</h1>
            <p>Pick a sentence from an interview. TapeCheck finds what the same person said about it in earlier podcasts and puts the two side by side.</p>
            <div className="acts">
              <button className="btn first" onClick={sample} disabled={busy}>
                Try the sample
              </button>
              <a className="btn" href="#start">
                Start a check
              </a>
            </div>
            <p role="alert">{problem}</p>
            <p className="mute">
              No account needed. What you check is erased after 24 hours.
              <br />
              <ChecksLeft />
            </p>
          </div>
          <section className="glance" aria-label="An example">
            <p className="small mute">An example. The people and the shows are invented.</p>
            <Then mentions={SAMPLE_GLANCE.mentions} picked={0} saidAt={TODAY} sample big steps={null} />
            <Now sentence={SAMPLE_GLANCE.sentence} saidAt={TODAY} big>
              <SampleSource />
            </Now>
          </section>
        </div>
        <HowItWorks saidAt={TODAY}>
          One sentence from the sample, from the moment it is said to its answer. The people and the shows are invented.{" "}
          <button className="link" onClick={sample} disabled={busy}>
            Open the sample interview
          </button>
        </HowItWorks>
        <Limits />
        <Start />
      </main>
      <Foot />
    </>
  );
}

const Limits = () => (
  <section id="limits" className="block" aria-labelledby="limits-title">
    <header className="title">
      <h2 id="limits-title">Good to know</h2>
      <p className="mute">Two sentences with years between them are easy to read the wrong way.</p>
    </header>
    <dl className="notes">
      <div>
        <dt>No verdict</dt>
        <dd>There is no score. People learn, and facts change between two dates. You decide what the difference means.</dd>
      </div>
      <div>
        <dt>Listen before you repeat it</dt>
        <dd>We show a few lines of a machine transcript. Every quote links to its source.</dd>
      </div>
      <div>
        <dt>Not everything is in the archive</dt>
        <dd>Some podcasts are missing and some names are misheard. Finding nothing does not mean nothing was said.</dd>
      </div>
      <div>
        <dt>Erased after 24 hours</dt>
        <dd>
          Only this browser can open what you check. For people aged 13 and over. <a href={REMOVAL}>Ask us to remove something</a>
        </dd>
      </div>
    </dl>
  </section>
);

function Start() {
  const convex = useConvex();
  const recordings = useQuery(api.listening.recordings.mine, { visitorKey });
  const checks = useQuery(api.checks.checks.mine, { visitorKey });
  const { busy, problem, run } = useTask();
  const listen = (source: Source, file?: File) => run(async () => go(`/listen/${await record(convex, source, file)}`));
  return (
    <section id="start" className="block" aria-labelledby="start-title">
      <header className="title">
        <h2 id="start-title">Start a check</h2>
        <p className="mute">Play an interview and pick from what you hear, or type a sentence you remember.</p>
      </header>
      <div className="pair">
        <section className="side" aria-labelledby="listen">
          <h3 id="listen">Listen to an interview</h3>
          <p className="mute">Words appear as people talk, and sentences you can check get marked.</p>
          <ul className="sources">
            <li>
              <b>Browser tab</b>
              <span className="mute">{canShareTab ? "An interview playing in another tab" : "Works in a browser on a computer"}</span>
              <button className="btn" onClick={() => listen("tab")} disabled={busy || !canShareTab}>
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
          <h3 id="type">Check one sentence</h3>
          <p className="mute">You already know who said it, what they said and when.</p>
          <SentenceForm />
        </section>
      </div>
      <Mine recordings={recordings ?? []} checks={checks ?? []} />
    </section>
  );
}
