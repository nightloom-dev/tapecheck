import { useMutation, useQuery } from "convex/react";
import { useEffect, useRef, useState } from "react";
import { timecode } from "../../core/dates";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { useLive } from "../audio/recorder";
import { Panel } from "../parts/Panel";
import { explain } from "../parts/messages";
import { checkOf, isUnsure, labelOf, nameOf, type Picked, type Recording } from "../parts/recording";
import { Foot, Top } from "../parts/Top";
import { Transcript } from "../parts/Transcript";
import { useTask } from "../parts/useTask";
import { to } from "../router";
import { visitorKey } from "../visitor";

const find = (row: Recording, id: string): Picked | null => {
  const statement = row.statements.find((one) => one._id === id) ?? row.statements.find((one) => one.line === id);
  const line = row.lines.find((one) => one._id === (statement?.line ?? id));
  return line ? { line, statement } : null;
};

export function Listen({ recording }: { recording: Id<"recordings"> }) {
  const row = useQuery(api.listening.recordings.open, { visitorKey, recording });
  return row ? <Interview row={row} /> : <Top />;
}

function Interview({ row }: { row: Recording }) {
  const live = useLive();
  const here = live?.recording === row._id ? live : null;
  // The picked words live in the address, so Back returns to them.
  const [pickedId, setPicked] = useState(() => location.hash.slice(1));
  const picked = find(row, pickedId);
  const checkLine = useMutation(api.checks.checks.checkLine);
  const { busy, problem, run, reset } = useTask();

  const start = ({ line, statement }: Picked) => run(() => checkLine({ visitorKey, line: line._id, statement: statement?._id }));
  const pick = (next: Picked | null) => {
    const id = next ? (next.statement?._id ?? next.line._id) : "";
    setPicked(id);
    history.replaceState(null, "", id ? `#${id}` : location.pathname);
    if (next && !isUnsure(next) && nameOf(row, labelOf(next)) && !checkOf(row, next)) void start(next);
    else reset();
  };
  const close = () => {
    document.querySelector<HTMLElement>('.lines [aria-pressed="true"]')?.focus();
    pick(null);
  };
  useEffect(() => {
    if (!picked) return;
    const leave = (event: KeyboardEvent) => event.key === "Escape" && close();
    addEventListener("keydown", leave);
    return () => removeEventListener("keydown", leave);
  });
  const newest = useNewest(row.lines.length, here?.speaking?.text, !!here);

  return (
    <>
      <Top title={row.title} sample={row.source === "sample"}>
        <a className="btn" {...to("/#start")}>
          New check
        </a>
      </Top>
      <main>
        <div className="title">
          <h1>{row.title}</h1>
          {row.source === "sample" ? <Replay finished={row.finished} close={() => pick(null)} /> : <Status row={row} live={here} />}
        </div>
        <div className="listen" data-picked={!!picked}>
          <Transcript row={row} picked={picked} pick={pick} speaking={here?.speaking ?? null} />
          <Panel row={row} picked={picked} busy={busy} problem={problem} start={start} close={close} />
        </div>
        {newest && (
          <button className="btn newest" onClick={newest}>
            Newest words
          </button>
        )}
      </main>
      <Foot />
    </>
  );
}

function Replay({ finished, close }: { finished: boolean; close: () => void }) {
  const startSample = useMutation(api.listening.recordings.startSample);
  const { busy, problem, run } = useTask();
  const again = async () => {
    await startSample({ visitorKey });
    close();
  };
  return (
    <div className="acts">
      <p className="mute">{finished ? "Pick a marked sentence to see what the same person said before." : "Replaying a sample interview."}</p>
      {finished && (
        <button className="btn" onClick={() => run(again)} disabled={busy}>
          Play again
        </button>
      )}
      <p role="alert">{problem}</p>
    </div>
  );
}

function Status({ row, live }: { row: Recording; live: ReturnType<typeof useLive> }) {
  const running = live?.state === "live" || live?.state === "connecting";
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running]);
  if (running)
    return (
      <div className="acts">
        <p role="status">
          <b>{live.state === "live" ? "Listening" : "Connecting"}</b>
        </p>
        <span className="clock">{timecode((now - row.startedAt) / 1000)}</span>
        <button className="btn" onClick={live.stop}>
          Stop
        </button>
      </div>
    );
  if (live?.state === "failed") return <p role="alert">Transcription stopped. {live.error ? `${explain(live.error)} ` : ""}Everything heard so far is below and can be checked.</p>;
  return <p className="mute">{row.finished ? "Finished. Every sentence can still be checked." : "Not listening in this tab. Sentences heard so far can be checked."}</p>;
}

/** Keeps the newest words in view while the reader is at the end. Once they scroll up, returns the way back down. */
function useNewest(lines: number, speaking: string | undefined, live: boolean): (() => void) | null {
  const follow = useRef(true);
  const [away, setAway] = useState(false);
  const down = () => scrollTo({ top: document.documentElement.scrollHeight });
  useEffect(() => {
    const look = () => {
      follow.current = innerHeight + scrollY > document.documentElement.scrollHeight - 160;
      setAway(!follow.current);
    };
    addEventListener("scroll", look, { passive: true });
    return () => removeEventListener("scroll", look);
  }, []);
  useEffect(() => {
    if (live && follow.current) down();
  }, [lines, speaking, live]);
  return live && away ? down : null;
}
