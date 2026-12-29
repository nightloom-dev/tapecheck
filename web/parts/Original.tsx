import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import { timecode } from "../../core/dates";
import { isAudioFile, linkAtMoment } from "../../core/links";
import { visitorKey } from "../visitor";
import { Cap } from "./icons";
import type { Mention } from "./mention";
import { useTask } from "./useTask";

const focus = (element: HTMLElement | null) => element?.focus();

/** The main key of an answer: hear it said. The episode is looked up when somebody asks for it. */
export function Original({ mention: { check, original, link, quote, lines } }: { mention: Mention }) {
  const { seconds } = lines[quote.first]!;
  const at = timecode(seconds);
  const askOriginal = useMutation(api.checks.checks.askOriginal);
  const { problem, run } = useTask();
  const [wanted, setWanted] = useState(false);
  const finding = wanted && !problem;
  const find = () => {
    if (finding) return;
    setWanted(true);
    void run(() => askOriginal({ visitorKey, check: check! }));
  };
  if (check && quote.main && original === undefined)
    return (
      <div className="listen-to">
        <button className="key main" onClick={find} aria-disabled={finding}>
          <Cap icon="play" name={finding ? "Finding the episode…" : `Listen at ${at}`} note="The original episode" />
        </button>
        <p role="alert">{problem}</p>
      </div>
    );
  if (original && isAudioFile(original)) return <Player url={linkAtMoment(original, seconds)} at={at} open={wanted} />;
  return (
    <a className="key main" ref={wanted ? focus : undefined} href={original ? linkAtMoment(original, seconds) : link} target="_blank" rel="noreferrer">
      <Cap icon="page" name={`Open at ${at}`} note={original ? "The original episode, in a new tab" : "In the podcast archive, in a new tab"} />
    </a>
  );
}

/** Plays the publisher's own file from the publisher's address. */
function Player({ url, at, open }: { url: string; at: string; open: boolean }) {
  const [state, setState] = useState<"closed" | "open" | "failed">(open ? "open" : "closed");
  if (state === "closed")
    return (
      <button className="key main" onClick={() => setState("open")}>
        <Cap icon="play" name={`Listen at ${at}`} note="The original episode" />
      </button>
    );
  return (
    <div className="listen-to">
      {state === "open" ? (
        <audio ref={focus} src={url} controls autoPlay aria-label={`The original episode, from ${at}`} onError={() => setState("failed")} />
      ) : (
        <p role="status">
          It does not play here.{" "}
          <a href={url} target="_blank" rel="noreferrer">
            Open the audio file
          </a>{" "}
          and go to {at}.
        </p>
      )}
    </div>
  );
}
