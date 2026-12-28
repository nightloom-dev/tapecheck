import { useQuery } from "convex/react";
import { timecode } from "../../core/dates";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { Comparison, Now } from "../parts/Comparison";
import { areShort } from "../parts/mention";
import { mentionsFound } from "../parts/messages";
import { NotThem } from "../parts/NotThem";
import { Progress } from "../parts/Progress";
import { Foot, Top } from "../parts/Top";
import { go, to } from "../router";
import { visitorKey } from "../visitor";

export function Check({ check: id }: { check: Id<"checks"> }) {
  const check = useQuery(api.checks.checks.open, { visitorKey, check: id });
  if (!check) return <Top />;
  const name = check.person?.name ?? check.name;
  const from = check.heardIn ?? "Typed by you";
  const source = (
    <p>
      <b>{from}</b>
      <span className="mute">{check.seconds === undefined ? "Words and date as you typed them." : `${name}, ${timecode(check.seconds)}`}</span>
    </p>
  );
  return (
    <>
      <Top title={name} sample={check.sample}>
        <a className="btn" {...to(check.recording ? `/listen/${check.recording}#${check.statement ?? check.line}` : "/#start")}>
          {check.recording ? "Back to the interview" : "New check"}
        </a>
      </Top>
      <main>
        <div className="title">
          <h1>{name}</h1>
          <NotThem check={check} then={(next) => go(`/check/${next}`)} />
        </div>
        <p className="unseen" role="status">
          {check.stage === "done" && `${mentionsFound(check.quotes.length)} found`}
        </p>
        {check.stage === "done" ? (
          <Comparison mentions={check.quotes} sentence={check.sentence} saidAt={check.saidAt} sample={check.sample} from={from}>
            {source}
          </Comparison>
        ) : (
          <section className="pair">
            <div className="side">
              <Progress check={check} />
            </div>
            <Now sentence={check.sentence} saidAt={check.saidAt} big={areShort(check.sentence, [])}>
              {source}
            </Now>
          </section>
        )}
      </main>
      <Foot />
    </>
  );
}
