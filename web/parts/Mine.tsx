import type { FunctionReturnType } from "convex/server";
import type { api } from "../../convex/_generated/api";
import { to } from "../router";
import { checkName } from "./messages";

type Props = {
  recordings: FunctionReturnType<typeof api.listening.recordings.mine>;
  checks: FunctionReturnType<typeof api.checks.checks.mine>;
};

const interviewState = ({ source, finished, checks }: Props["recordings"][number]) =>
  checks ? `${checks} checked` : source === "sample" ? "Sample" : finished ? "Finished" : "Open";

/** What this browser made today. A check of an interview is found inside that interview. */
export function Mine({ recordings, checks }: Props) {
  const rows = [
    ...recordings.map((row) => ({ path: `/listen/${row._id}`, at: row.startedAt, title: row.title, who: "Interview", state: interviewState(row) })),
    ...checks.filter((row) => !row.recording).map((row) => ({ path: `/check/${row._id}`, at: row.askedAt, title: row.sentence, who: row.person?.name ?? row.name, state: checkName(row) })),
  ];
  if (!rows.length) return null;
  return (
    <section aria-labelledby="mine">
      <div className="title">
        <h2 id="mine">Your interviews and checks, last 24 hours</h2>
      </div>
      <ul className="mine">
        {rows
          .sort((a, b) => b.at - a.at)
          .slice(0, 6)
          .map((row) => (
            <li key={row.path}>
              <a {...to(row.path)}>
                <span className="mute">{new Date(row.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                <b>{row.who}</b>
                <span className="words">{row.title}</span>
                <span className="mute">{row.state}</span>
              </a>
            </li>
          ))}
      </ul>
    </section>
  );
}
