import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { visitorKey } from "../visitor";
import type { OpenCheck } from "./Progress";
import { useTask } from "./useTask";

/** Who the archive took the name for, and the way out when it is a namesake. */
export function NotThem({ check, then }: { check: OpenCheck; then?: (check: Id<"checks">) => void }) {
  const ask = useMutation(api.checks.checks.anotherPerson);
  const { busy, problem, run } = useTask();
  const { person, sample, stage } = check;
  const another = () =>
    run(async () => {
      const next = await ask({ visitorKey, check: check._id });
      then?.(next);
    });
  if (!person) return null;
  return (
    <p className="them meta">
      {person.about || person.name}{" "}
      {!sample && (stage === "done" || stage === "nothing") && (
        <button className="link" onClick={another} disabled={busy}>
          Not this person
        </button>
      )}
      <span role="alert">{problem}</span>
    </p>
  );
}
