import { useMutation, useQuery } from "convex/react";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { timecode } from "../../core/dates";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { useLive } from "../audio/recorder";
import { Icon } from "../parts/icons";
import type { Mention } from "../parts/mention";
import { Panel } from "../parts/Panel";
import { explain } from "../parts/messages";
import { checkOf, isUnsure, labelOf, nameOf, type Picked, type Recording } from "../parts/recording";
import { Foot, Top } from "../parts/Top";
import { Transcript } from "../parts/Transcript";
import { useTask } from "../parts/useTask";
import { go, to } from "../router";
import { visitorKey } from "../visitor";

/** One column, as in screens.css. */
const NARROW = "(max-width: 899px)";

const find = (row: Recording, id: string): Picked | null => {
  const statement = row.statements.find((one) => one._id === id) ?? row.statements.find((one) => one.line === id);
  const line = row.lines.find((one) => one._id === (statement?.line ?? id));
  return line ? { line, statement } : null;
};

export function Listen({ recording }: { recording: Id<"recordings"> }) {
  const row = useQuery(api.listening.recordings.open, { visitorKey, recording });
  return row ? <Interview row={row} /> : <Top />;
}

/** Answers that come with the page, by the id of their check. Only these sentences can be picked. */
export type Ready = { first: string; answers: Record<string, Mention[]>; check: (picked: Picked) => void };

export function Interview({ row, ready }: { row: Recording; ready?: Ready }) {
  const live = useLive();
  const here = live?.recording === row._id ? live : null;
  // The picked words live in the address, so Back returns to them.
  const [pickedId, setPicked] = useState(() => location.hash.slice(1) || (ready?.first ?? ""));
  const picked = find(row, pickedId);
  const checkLine = useMutation(api.checks.checks.checkLine);
  const { busy, problem, run, reset } = useTask();

  const start = ({ line, statement }: Picked) => run(async () => (ready ? ready.check({ line, statement }) : checkLine({ visitorKey, line: line._id, statement: statement?._id })));
  const pick = (next: Picked | null) => {
    const id = next ? (next.statement?._id ?? next.line._id) : "";
    setPicked(id);
    history.replaceState(null, "", id ? `#${id}` : location.pathname);
    if (next && !isUnsure(next) && nameOf(row, labelOf(next)) && !checkOf(row, next)) void start(next);
    else reset();
  };
  // On a phone the interview is out of sight while an answer is open, and only comes back when it is closed.
  const close = () => {
    const from = document.querySelector<HTMLElement>('.lines [aria-pressed="true"]');
    flushSync(() => pick(null));
    from?.focus();
  };
  useEffect(() => {
    if (picked && matchMedia(NARROW).matches) scrollTo({ top: 0, behavior: "instant" });
  }, [pickedId, !picked]);
  useEffect(() => {
    if (!picked) return;
    const leave = (event: KeyboardEvent) => event.key === "Escape" && close();
    addEventListener("keydown", leave);
    return () => removeEventListener("keydown", leave);
  });
  // Only names the visitor saved. A suggested one was heard, so it may be misheard, and a hint would keep it that way.
  const names = row.speakers.flatMap(({ name }) => name ?? []).join("\n");
  const expect = here?.expect;
  useEffect(() => {
    if (names) expect?.(names.split("\n"));
  }, [names, expect]);
  const newest = useNewest(row.lines.length, here?.speaking?.text, !!here);

  return (
    <>
      <Top title={row.title} sample={row.source === "sample"}>
        <a {...to("/#start")}>New check</a>
      </Top>
      <main className="desk" data-picked={!!picked}>
        <div className="papers">
          <header className="clip">
            <h1>{row.title}</h1>
            {ready ? <Prepared /> : row.source === "sample" ? <Replay finished={row.finished} close={() => pick(null)} /> : <Status row={row} live={here} />}
            {picked && (
              <button className="push back" onClick={close}>
                <Icon name="back" />
                Back to the interview
              </button>
            )}
          </header>
          <div className="sheet">
            <Transcript row={row} picked={picked} pick={pick} speaking={here?.speaking ?? null} marked={!!ready} />
          </div>
        </div>
        <Panel row={row} answers={ready?.answers} picked={picked} live={!!here || !row.finished} busy={busy} problem={problem} start={start} pick={pick} close={close} />
        {newest && (
          <button className="push newest" onClick={newest}>
            Newest words
          </button>
        )}
      </main>
      <Foot />
    </>
  );
}

function Prepared() {
  const startSample = useMutation(api.listening.recordings.startSample);
  const { busy, problem, run } = useTask();
  return (
    <>
      <p>An example with its answers ready. Pick a yellow sentence.</p>
      <button className="push" onClick={() => run(async () => go(`/listen/${await startSample({ visitorKey })}`))} disabled={busy}>
        <Icon name="play" />
        Play it live
      </button>
      <p role="alert">{problem}</p>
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
    <>
      <p>{finished ? "Pick a yellow sentence to see what the same person said before." : "Replaying a sample interview."}</p>
      {finished && (
        <button className="push" onClick={() => run(again)} disabled={busy}>
          <Icon name="play" />
          Play again
        </button>
      )}
      <p role="alert">{problem}</p>
    </>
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
      <>
        <p>
          <span role="status">{live.state === "live" ? "Listening" : "Connecting"}</span> <time>{timecode((now - row.startedAt) / 1000)}</time>
        </p>
        <button className="push" onClick={live.stop}>
          <Icon name="stop" />
          Stop
        </button>
      </>
    );
  if (live?.state === "failed") return <p role="alert">Transcription stopped. {live.error ? `${explain(live.error)} ` : ""}Everything heard so far is below and can be checked.</p>;
  return <p>{row.finished ? "Finished. Every sentence can still be checked." : "Not listening in this tab. Sentences heard so far can be checked."}</p>;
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
