import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { Comparison, Now } from "../parts/Comparison";
import { mentionsFound } from "../parts/messages";
import { NotThem } from "../parts/NotThem";
import { headline, Progress } from "../parts/Progress";
import { Recorder } from "../parts/Recorder";
import { Side } from "../parts/Side";
import { Foot, Top } from "../parts/Top";
import { NoYears } from "../parts/Years";
import { go, to } from "../router";
import { visitorKey } from "../visitor";

/** The answer to a typed sentence. */
export function Check({ check: id }: { check: Id<"checks"> }) {
  const check = useQuery(api.checks.checks.open, { visitorKey, check: id });
  if (!check) return <Top />;
  const name = check.person?.name ?? check.name;
  const person = <NotThem check={check} then={(next) => go(`/check/${next}`)} />;
  const source = <p className="meta">{check.heardIn ?? "Words and date as you typed them"}</p>;
  return (
    <>
      <Top title={name} sample={check.sample}>
        <a {...to("/#start")}>New check</a>
      </Top>
      <main className="single">
        <h1>{name}</h1>
        <p className="unseen" role="status">
          {check.stage === "done" && `${mentionsFound(check.quotes.length)} found`}
        </p>
        {check.stage === "done" ? (
          <Comparison mentions={check.quotes} sentence={check.sentence} saidAt={check.saidAt} sample={check.sample} person={person}>
            {source}
          </Comparison>
        ) : (
          <Recorder years={<NoYears>{headline(check)}</NoYears>}>
            <Side kind="then" word="Then">
              <Progress check={check} />
              {person}
            </Side>
            <Now sentence={check.sentence} saidAt={check.saidAt} long={check.sentence.length > 140}>
              {source}
            </Now>
          </Recorder>
        )}
      </main>
      <Foot />
    </>
  );
}
