import { LONGEST_RECORDING, readTurn, type Turn } from "../../core/turns";
import type { Sound } from "./sound";

const SOCKET = "wss://streaming.assemblyai.com/v3/ws";
const PIECE = 0.1;
/** Sound kept while a connection opens. */
const MOST_WAITING = 300;
const MOST_CONNECTIONS = 4;
const LAST_WORDS = 5000;

export type State = "connecting" | "live" | "ended" | "failed";

type Listener = {
  mintToken: () => Promise<string>;
  /** Called for every version of a turn. `order` numbers the finished ones without gaps. */
  onTurn: (turn: Turn, order: number) => void;
  onState: (state: State) => void;
};

/** Sends sound to AssemblyAI and reports turns until the returned function is called, the sound ends or the time is up. */
export function transcribe(sound: Sound, { mintToken, onTurn, onState }: Listener): () => void {
  let waiting: ArrayBuffer[] = [];
  let socket: WebSocket | null = null;
  let sent = 0;
  let connections = 0;
  let order = 0;
  let over = false;

  const finish = (state: State) => {
    over = true;
    sound.stop();
    onState(state);
  };

  const flush = () => {
    if (socket?.readyState !== WebSocket.OPEN) return;
    for (const piece of waiting) socket.send(piece);
    sent += waiting.length;
    waiting = [];
  };

  const connect = async () => {
    onState("connecting");
    connections += 1;
    const connection = connections;
    let token: string;
    try {
      token = await mintToken();
    } catch {
      if (!over) finish("failed");
      return;
    }
    if (over) return;
    const query = { token, speech_model: "assemblyai-stt-3-7-realtime", sample_rate: String(sound.rate), speaker_labels: "true" };
    const opened = new WebSocket(`${SOCKET}?${new URLSearchParams(query)}`);
    socket = opened;
    let beganAt = 0;
    opened.onopen = () => {
      beganAt = sent * PIECE;
      onState("live");
      flush();
    };
    opened.onmessage = ({ data }) => {
      const turn = readTurn(JSON.parse(String(data)), connection, beganAt);
      if (!turn) return;
      onTurn(turn, order);
      if (turn.finished) order += 1;
    };
    opened.onclose = () => {
      if (over) return;
      if (connections < MOST_CONNECTIONS) void connect();
      else finish("failed");
    };
  };

  const stop = () => {
    if (over) return;
    over = true;
    sound.stop();
    if (socket?.readyState !== WebSocket.OPEN) {
      socket?.close();
      onState("ended");
      return;
    }
    // The last words are still on their way: AssemblyAI sends them before it closes.
    const closing = socket;
    const timer = setTimeout(() => closing.close(), LAST_WORDS);
    closing.onclose = () => {
      clearTimeout(timer);
      onState("ended");
    };
    closing.send(JSON.stringify({ type: "Terminate" }));
  };

  sound.onPiece = (piece) => {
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
  return stop;
}
