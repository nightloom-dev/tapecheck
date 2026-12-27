import { useConvex, useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import { record } from "../audio/recorder";
import type { Source } from "../audio/sound";
import { explain } from "../parts/messages";
import { go, to } from "../router";
import { visitorKey } from "../visitor";

export function Home() {
  const convex = useConvex();
  const startSample = useMutation(api.listening.recordings.startSample);
  const recordings = useQuery(api.listening.recordings.mine, { visitorKey });
  const [problem, setProblem] = useState("");
  const listen = (source: Source, file?: File) =>
    record(convex, source, file).then((id) => go(`/listen/${id}`), (error) => setProblem(explain(error)));
  return (
    <main>
      <h1>TapeCheck</h1>
      <button onClick={() => listen("tab")}>Browser tab</button>
      <button onClick={() => listen("microphone")}>Microphone</button>
      <input type="file" aria-label="Audio file" accept="audio/*,video/*" onChange={(event) => event.target.files?.[0] && listen("file", event.target.files[0])} />
      <button onClick={() => startSample({ visitorKey }).then((id) => go(`/listen/${id}`), (error) => setProblem(explain(error)))}>Sample</button>
      <p role="alert">{problem}</p>
      <ul>{recordings?.map((row) => <li key={row._id}><a {...to(`/listen/${row._id}`)}>{row.title}</a></li>)}</ul>
    </main>
  );
}
