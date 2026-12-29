import { useConvex, useMutation } from "convex/react";
import { useEffect } from "react";
import { api } from "../../convex/_generated/api";
import { timecode } from "../../core/dates";
import { SAMPLE_GLANCE, SAMPLE_INTERVIEW } from "../../core/sample";
import { record } from "../audio/recorder";
import type { Source } from "../audio/sound";
import { ChecksLeft } from "../parts/ChecksLeft";
import { Now } from "../parts/Comparison";
import { HowItWorks } from "../parts/HowItWorks";
import { Cap } from "../parts/icons";
import { Limits } from "../parts/Limits";
import { Then } from "../parts/mention";
import { Recorder } from "../parts/Recorder";
import { Start } from "../parts/Start";
import { Foot, Top } from "../parts/Top";
import { useTask } from "../parts/useTask";
import { WAYS } from "../parts/ways";
import { Years } from "../parts/Years";
import { OneQuestion } from "../parts/OneQuestion";
import { go } from "../router";
import { visitorKey } from "../visitor";

const TODAY = Date.now();

/** One block after another: an answer, how it is found, what years of answers look like, where to start, what to keep in mind. */
export function Home() {
  const convex = useConvex();
  const startSample = useMutation(api.listening.recordings.startSample);
  const { busy, problem, run } = useTask();
  const sample = () => run(async () => go(`/listen/${await startSample({ visitorKey })}`));
  const listen = (source: Source, file?: File) => run(async () => go(`/listen/${await record(convex, source, file)}`));
  // The browser looks for the block in the address before the page is drawn.
  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
  }, []);
  return (
    <>
      <Top>
        <a href="#how">How it works</a>
        <a href="#limits">Good to know</a>
        <a href="#start">Start a check</a>
      </Top>
      <main>
        <div className="hero">
          <div className="pitch">
            <h1>What did they say about it before?</h1>
            <p>Play an interview and pick a sentence. TapeCheck finds what the same person said about it on earlier podcasts.</p>
            <p className="small">
              No account. What you check is erased after 24 hours.
              <br />
              <ChecksLeft />
            </p>
          </div>
          <section aria-label="An example">
            <Recorder
              years={<Years mentions={SAMPLE_GLANCE.mentions} picked={0} saidAt={TODAY} />}
              keys={
                <>
                  <button className="key main" onClick={sample} disabled={busy}>
                    <Cap icon="play" name="Play the sample" note="One minute, nothing to set up" />
                  </button>
                  {WAYS.map((way) => (
                    <a key={way.source} className="key" href="#start">
                      <Cap icon={way.icon} name={way.name} note={way.note} />
                    </a>
                  ))}
                  <a className="key" href="#start">
                    <Cap icon="check" name="Sentence" note="You type it" />
                  </a>
                </>
              }
            >
              <Then mentions={SAMPLE_GLANCE.mentions} picked={0} sample long={false} />
              <Now sentence={SAMPLE_GLANCE.sentence} saidAt={TODAY} from={SAMPLE_INTERVIEW.show} long={false}>
                <p className="meta">{`${timecode(SAMPLE_GLANCE.seconds)} in “${SAMPLE_INTERVIEW.title}”, host ${SAMPLE_INTERVIEW.speakers[0]!.name}`}</p>
              </Now>
            </Recorder>
            <p className="small invented">Sample: invented people and shows.</p>
            <p role="alert">{problem}</p>
          </section>
        </div>
        <HowItWorks sample={sample} busy={busy} />
        <OneQuestion saidAt={TODAY} />
        <Start listen={listen} busy={busy} problem={problem} />
        <Limits />
      </main>
      <Foot />
    </>
  );
}
