import { ConvexError } from "convex/values";
import { LONGEST_RECORDING, readTurn, type Turn } from "../../core/turns";
import type { Sound } from "./sound";

const SOCKET = "wss://streaming.assemblyai.com/v3/ws";
const PIECE = 0.1;
/** Sound kept while a connection opens. */
const MOST_WAITING = 300;
const MOST_CONNECTIONS = 4;
const LAST_WORDS = 5000;
/** How long a stopped recording waits for a connection when there is still sound to send. */
const LAST_CONNECTION = 10_000;
const PAUSE = 2000;
/** AssemblyAI takes no longer hints. */
const LONGEST_HINT = 50;

export type State = "connecting" | "live" | "ended" | "failed";

type Listener = {
  mintToken: () => Promise<string>;
  /** Called for every version of a turn. `order` numbers the finished ones without gaps. */
  onTurn: (turn: Turn, order: number) => void;
  /** `error` says why it failed, when that is known. */
  onState: (state: State, error?: unknown) => void;
};

type Transcription = {
  stop: () => void;
  /** Names to listen for from now on. They replace the ones before. */
  expect: (names: string[]) => void;
};

/** Sends sound to AssemblyAI and reports turns until it is stopped, the sound ends or the time is up. */
export function transcribe(sound: Sound, { mintToken, onTurn, onState }: Listener): Transcription {
  let waiting = sound.early;
  let socket: WebSocket | null = null;
  let sent = 0;
  let connections = 0;
  let order = 0;
  let names: string[] = [];
  let unfinished: Turn | null = null;
  /** Stopped, but the last words are still on their way. */
  let ending = false;
  let over = false;
  let patience: ReturnType<typeof setTimeout> | undefined;

  const report = (turn: Turn) => {
    onTurn(turn, order);
    unfinished = turn.finished ? null : turn;
    if (turn.finished) order += 1;
  };
  /** The connection is gone, so nobody will finish the turn that was being spoken. Its words are kept as they are. */
  const closeTurn = () => {
    if (unfinished) report({ ...unfinished, finished: true });
  };

  const end = () => {
    if (over) return;
    over = true;
    clearTimeout(patience);
    socket?.close();
    closeTurn();
    onState("ended");
  };

  const fail = (error?: unknown) => {
    over = true;
    clearTimeout(patience);
    sound.stop();
    onState("failed", error);
  };

  /** The server's own refusal will not change. Anything else may be a moment without a network. */
  const askToken = () =>
    mintToken().catch(async (error: unknown) => {
      if (error instanceof ConvexError) throw error;
      await new Promise((resolve) => setTimeout(resolve, PAUSE));
      return mintToken();
    });

  const flush = () => {
    if (socket?.readyState !== WebSocket.OPEN) return;
    for (const piece of waiting) socket.send(piece);
    sent += waiting.length;
    waiting = [];
  };

  /** A new connection knows no names, so each one is told. */
  const sendNames = () => {
    if (names.length && socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: "UpdateConfiguration", keyterms_prompt: names }));
  };

  /** AssemblyAI sends the last words before it closes the connection. */
  const askForLastWords = (from: WebSocket) => {
    clearTimeout(patience);
    patience = setTimeout(end, LAST_WORDS);
    from.send(JSON.stringify({ type: "Terminate" }));
  };

  const connect = async () => {
    if (over) return;
    onState("connecting");
    connections += 1;
    const connection = connections;
    let token: string;
    try {
      token = await askToken();
    } catch (error) {
      if (!over) fail(error);
      return;
    }
    if (over) return;
    const query = { token, speech_model: "assemblyai-stt-3-7-realtime", sample_rate: String(sound.rate), speaker_labels: "true" };
    const opened = new WebSocket(`${SOCKET}?${new URLSearchParams(query)}`);
    socket = opened;
    let beganAt = 0;
    opened.onopen = () => {
      beganAt = sent * PIECE;
      if (!ending) onState("live");
      sendNames();
      flush();
      if (ending) askForLastWords(opened);
    };
    opened.onmessage = ({ data }) => {
      const turn = readTurn(JSON.parse(String(data)), connection, beganAt);
      if (turn && !over) report(turn);
    };
    opened.onclose = () => {
      if (over) return;
      closeTurn();
      if (ending && !waiting.length) return end();
      if (connections >= MOST_CONNECTIONS) return fail();
      onState("connecting");
      setTimeout(() => void connect(), (connections - 1) * PAUSE);
    };
  };

  const stop = () => {
    if (ending || over) return;
    ending = true;
    sound.stop();
    if (socket?.readyState === WebSocket.OPEN) return askForLastWords(socket);
    closeTurn();
    // The next connection is already on its way, and it takes the sound that is waiting.
    if (waiting.length) patience = setTimeout(end, LAST_CONNECTION);
    else end();
  };

  sound.onPiece = (piece) => {
    if (ending) return;
    waiting.push(piece);
    if (waiting.length > MOST_WAITING) {
      waiting.shift();
      sent += 1; // Lost, but its time has passed.
    }
    flush();
    if (sent * PIECE >= LONGEST_RECORDING) stop();
  };
  sound.onEnd = stop;
  void connect();
  const expect = (next: string[]) => {
    names = [...new Set(next)].filter((name) => name.length <= LONGEST_HINT);
    if (!ending) sendNames();
  };
  return { stop, expect };
}
