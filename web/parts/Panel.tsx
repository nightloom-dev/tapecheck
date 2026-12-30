import { useQuery } from "convex/react";
import type { ReactNode } from "react";
import { api } from "../../convex/_generated/api";
import { nowOrLater, readersDay, timecode } from "../../core/dates";
import { visitorKey } from "../visitor";
import { ChecksLeft, useBudget } from "./ChecksLeft";
import { Comparison, Now } from "./Comparison";
import { Cap } from "./icons";
import type { Mention } from "./mention";
import { mentionsFound } from "./messages";
import { NotThem } from "./NotThem";
import { headline, Progress } from "./Progress";
import { Recorder } from "./Recorder";
import { checkOf, isUnsure, labelOf, nextOf, type Picked, type Recording, voice } from "./recording";
import { Side } from "./Side";
import { NameForm, RecordedOn, SaidBy, WhoSaidIt } from "./voices";
import { NoYears } from "./Years";

type Props = {
  row: Recording;
  /** Answers that are here already, by the id of their check. */
  answers?: Record<string, Mention[]>;
  picked: Picked | null;
  live: boolean;
  busy: boolean;
  problem: string;
  start: (picked: Picked) => void;
  pick: (picked: Picked) => void;
  close: () => void;
};

/** Stays next to the interview and shows the picked sentence: who said it, the check, the earlier words. */
export function Panel(props: Props) {
  const { picked, row } = props;
  return (
    <aside className="rig" aria-label="Check" tabIndex={-1}>
      {picked ? <Sentence key={picked.line._id} {...props} picked={picked} /> : <Hint {...props} />}
      {!picked && row.source !== "sample" && row.speakers.length > 0 && (
        <section className="sheet voices">
          <h2>Who is speaking</h2>
          <p className="meta">The search needs full names. AssemblyAI gets them too, to hear them better.</p>
          {row.speakers.map((speaker) => (
            <NameForm key={speaker.label} recording={row._id} speaker={speaker} action={speaker.name ? "Change" : "Save"} />
          ))}
          <RecordedOn row={row} />
          <p className="meta">
            <ChecksLeft />
          </p>
        </section>
      )}
    </aside>
  );
}

/** Before anything is picked. The big key checks the next sentence, so nobody has to aim at a line that moves. */
function Hint({ row, answers, live, pick }: Props) {
  const count = row.statements.length;
  const next = nextOf(row, null, live);
  return (
    <Recorder
      years={<NoYears>{count ? `${count} ${count === 1 ? "sentence" : "sentences"} worth checking so far` : "Nothing marked yet"}</NoYears>}
      keys={
        <button className="key main" onClick={() => next && pick(next)} aria-disabled={!next}>
          <Cap icon="check" name={live ? "Check the newest" : "Check the next one"} note={next ? `“${next.statement!.sentence}”` : count ? "Every yellow sentence is checked" : "Waiting for a sentence worth checking"} />
        </button>
      }
    >
      <Side kind="then" word="Then">
        <p className="wait">What the same person said about it before comes here, with the date, the show and the host.</p>
      </Side>
      <Side kind="now" word={nowOrLater(row.saidAt)} day={readersDay(row.saidAt)}>
        <p className="wait">Pick a sentence. {answers ? "The yellow ones have their answers ready." : "Yellow ones are worth checking, and any other line can be checked too."}</p>
      </Side>
    </Recorder>
  );
}

function Sentence({ row, answers, picked, live, busy, problem, start, pick, close }: Props & { picked: Picked }) {
  const { line, statement } = picked;
  const known = checkOf(row, picked);
  const check = useQuery(api.checks.checks.open, known && !answers ? { visitorKey, check: known._id } : "skip");
  const mentions = check?.stage === "done" ? check.quotes : known && answers?.[known._id];
  const label = labelOf(picked);
  const sentence = statement?.sentence ?? line.text;
  const next = nextOf(row, picked, live);
  const real = row.source !== "sample";
  const keys = (
    <>
      <button className="key" onClick={() => next && pick(next)} aria-disabled={!next}>
        <Cap icon="next" name="Check the next" note={next ? `“${next.statement!.sentence}”` : "No other yellow sentence yet"} />
      </button>
      <button className="key close" onClick={close}>
        <Cap icon="close" name="Close" note="Back to the interview" />
      </button>
    </>
  );
  const said = (
    <>
      <p className="meta">
        {timecode(line.seconds)}, {voice(row, label)}
      </p>
      {real && !isUnsure(picked) && <SaidBy row={row} picked={picked} />}
    </>
  );
  return (
    <>
      <p className="unseen" role="status">
        {mentions && `${mentionsFound(mentions.length)} found`}
      </p>
      {mentions && !problem ? (
        <Comparison key={known!._id} mentions={mentions} sentence={sentence} saidAt={row.saidAt} sample={!real} person={real && check && <NotThem check={check} />} keys={keys}>
          {said}
        </Comparison>
      ) : (
        <Recorder years={<NoYears>{check ? headline(check) : busy ? "Looking for earlier words" : "Not checked yet"}</NoYears>} keys={keys}>
          <Side kind="then" word="Then">
            <Before {...{ row, picked, check, problem, start, busy: busy || !!known }} />
          </Side>
          <Now sentence={sentence} saidAt={row.saidAt} long={sentence.length > 140}>
            {said}
          </Now>
        </Recorder>
      )}
    </>
  );
}

type BeforeProps = Pick<Props, "row" | "busy" | "problem" | "start"> & { picked: Picked; check: Parameters<typeof Progress>[0]["check"] | undefined };

/** What stands in the place of the earlier words until they are found. */
function Before({ row, picked, check, busy, problem, start }: BeforeProps): ReactNode {
  const label = labelOf(picked);
  const speaker = row.speakers.find((one) => one.label === label);
  const real = row.source !== "sample";
  const usedUp = useBudget()?.left === 0 && real;
  const again = !usedUp && (
    <button className="push main" onClick={() => start(picked)}>
      Try again
    </button>
  );
  const rename = speaker && real && <NameForm key={label} recording={row._id} speaker={speaker} action="Save and check" then={() => start(picked)} />;
  if (problem)
    return (
      <div className="state">
        <p role="alert">{problem}</p>
        {again}
      </div>
    );
  if (isUnsure(picked)) return <WhoSaidIt row={row} picked={picked} start={start} />;
  if (!speaker?.name)
    return (
      <div className="state">
        <h3>Who is {voice(row, label)}?</h3>
        <p>The search needs a full name. It will be used for this voice in the whole interview.</p>
        {rename}
        {real && <RecordedOn row={row} />}
      </div>
    );
  if (check)
    return (
      <>
        <Progress check={check} retry={check.failure === "person" ? rename : check.stage === "failed" && again} />
        {real && check.stage === "nothing" && <NotThem check={check} />}
      </>
    );
  if (busy) return null;
  return (
    <div className="state">
      <p>Not checked yet.</p>
      <button className="push main" onClick={() => start(picked)}>
        Check this sentence
      </button>
    </div>
  );
}
