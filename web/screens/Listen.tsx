import { useQuery } from "convex/react";
import { timecode } from "../../core/dates";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { useLive } from "../audio/recorder";
import { visitorKey } from "../visitor";

export function Listen({ recording }: { recording: Id<"recordings"> }) {
  const live = useLive();
  const row = useQuery(api.listening.recordings.open, { visitorKey, recording });
  if (!row) return null;
  const here = live?.recording === recording ? live : null;
  return (
    <main>
      <h1>{row.title}</h1>
      <p role="status">{here?.state ?? "idle"} {row.finished ? "finished" : "open"}</p>
      {here && <button onClick={here.stop}>Stop</button>}
      <ol>{row.lines.map((line) => <li key={line._id}>{timecode(line.seconds)} {line.label}: {line.text}</li>)}</ol>
      {here?.speaking && <p>{here.speaking.label}: {here.speaking.text}</p>}
      <ul>{row.statements.map((one) => <li key={one._id}>{one.sentence}</li>)}</ul>
    </main>
  );
}
