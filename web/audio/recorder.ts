import type { ConvexReactClient } from "convex/react";
import { useSyncExternalStore } from "react";
import type { Turn } from "../../core/turns";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { visitorKey } from "../visitor";
import { openSound, type Source } from "./sound";
import { transcribe, type State } from "./transcribe";

type Live = {
  recording: Id<"recordings">;
  state: State;
  /** Why it stopped by itself. */
  error?: unknown;
  /** The turn being spoken now. Finished turns come back from the server. */
  speaking: Turn | null;
  stop: () => void;
  expect: (names: string[]) => void;
};

/** One recording at a time. It lives outside the screens, so it survives moving between them. */
let live: Live | null = null;
const listeners = new Set<() => void>();

const change = (next: Partial<Live>) => {
  if (live) live = { ...live, ...next };
  for (const listener of listeners) listener();
};

const warn = (event: BeforeUnloadEvent) => event.preventDefault();

/** Asks for the sound, starts a recording and returns its id. Throws `SoundError` or the server's error. */
export async function record(convex: ConvexReactClient, source: Source, file?: File): Promise<Id<"recordings">> {
  const sound = await openSound(source, file);
  let recording: Id<"recordings">;
  try {
    recording = await convex.mutation(api.listening.recordings.start, { visitorKey, title: sound.title, source });
  } catch (error) {
    sound.stop();
    throw error;
  }
  // Only now: when the sound is refused or a limit is reached, the running recording goes on.
  live?.stop();
  live = { recording, state: "connecting", speaking: null, stop: () => {}, expect: () => {} };
  const mine = () => live?.recording === recording;
  const { stop, expect } = transcribe(sound, {
    mintToken: () => convex.action(api.listening.token.mint, { visitorKey, recording }),
    onTurn: (turn, order) => {
      if (mine()) change({ speaking: turn.finished ? null : turn });
      const { label, seconds, text } = turn;
      if (turn.finished) void convex.mutation(api.listening.lines.add, { visitorKey, recording, order, label, seconds, text });
    },
    onState: (state, error) => {
      if (mine()) change({ state, error });
      if (state !== "ended" && state !== "failed") return;
      if (mine()) removeEventListener("beforeunload", warn);
      void convex.mutation(api.listening.recordings.finish, { visitorKey, recording });
    },
  });
  change({ stop, expect });
  addEventListener("beforeunload", warn);
  return recording;
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** The recording this tab is making, or the last one it made. */
export const useLive = () => useSyncExternalStore(subscribe, () => live);
