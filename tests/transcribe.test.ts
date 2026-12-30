import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Sound } from "../web/audio/sound";
import { transcribe } from "../web/audio/transcribe";

/** A connection that the test opens and closes itself. */
class Line {
  static OPEN = 1;
  static all: Line[] = [];
  readyState = 0;
  sent: unknown[] = [];
  onopen = () => {};
  onclose = () => {};
  onmessage = (_: { data: string }) => {};
  constructor() {
    Line.all.push(this);
  }
  send(message: unknown) {
    this.sent.push(message);
  }
  close() {
    this.readyState = 3;
  }
  open() {
    this.readyState = 1;
    this.onopen();
  }
  drop() {
    this.readyState = 3;
    this.onclose();
  }
  hear(transcript: string, end_of_turn: boolean) {
    this.onmessage({ data: JSON.stringify({ type: "Turn", transcript, end_of_turn, speaker_label: "A", words: [{ start: 0 }] }) });
  }
}

const PIECE = new ArrayBuffer(8);
const GOODBYE = JSON.stringify({ type: "Terminate" });
const start = (early: ArrayBuffer[] = []) => {
  const states: string[] = [];
  const words: string[] = [];
  const sound: Sound = { source: "file", title: "", rate: 48_000, early, onPiece: () => {}, onEnd: () => {}, stop: () => {} };
  const { stop, expect: listenFor } = transcribe(sound, {
    mintToken: async () => "token",
    onTurn: (turn) => turn.finished && words.push(turn.text),
    onState: (state) => states.push(state),
  });
  return { states, words, sound, stop, listenFor };
};
const wait = (milliseconds = 1) => vi.advanceTimersByTimeAsync(milliseconds);

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("WebSocket", Line);
  Line.all = [];
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("a clip that ends before the connection opens is still heard", async () => {
  const { states, words, sound } = start([PIECE, PIECE]);
  sound.onPiece(PIECE);
  sound.onEnd();
  await wait();
  const [line] = Line.all;
  line!.open();
  expect(line!.sent).toEqual([PIECE, PIECE, PIECE, GOODBYE]);
  line!.hear("All of it.", true);
  line!.drop();
  expect({ words, states }).toEqual({ words: ["All of it."], states: ["connecting", "ended"] });
});

test("stopping while the connection is lost keeps the words on the screen and the sound that waits", async () => {
  const { states, words, sound, stop } = start();
  await wait();
  Line.all[0]!.open();
  Line.all[0]!.hear("Half of", false);
  Line.all[0]!.readyState = 2;
  sound.onPiece(PIECE);
  stop();
  expect(words).toEqual(["Half of"]);
  Line.all[0]!.drop();
  await wait();
  Line.all[1]!.open();
  expect(Line.all[1]!.sent).toEqual([PIECE, GOODBYE]);
  Line.all[1]!.hear("the rest.", true);
  Line.all[1]!.drop();
  expect(words).toEqual(["Half of", "the rest."]);
  expect(states.at(-1)).toBe("ended");
});

test("a stopped recording does not wait for ever", async () => {
  const { states, sound, stop } = start();
  sound.onPiece(PIECE);
  stop();
  await wait();
  expect(states).toEqual(["connecting"]);
  await wait(10_000);
  expect(states).toEqual(["connecting", "ended"]);
});

test("every connection is told the names to listen for, before it gets sound", async () => {
  const hint = (...keyterms_prompt: string[]) => JSON.stringify({ type: "UpdateConfiguration", keyterms_prompt });
  const { sound, stop, listenFor } = start([PIECE]);
  await wait();
  Line.all[0]!.open();
  expect(Line.all[0]!.sent).toEqual([PIECE]);
  // One person can have two voices, and AssemblyAI takes no more than 50 characters.
  listenFor(["Alex Rowe", "Alex Rowe", "x".repeat(51)]);
  listenFor(["Alex Rowe", "Nora Quill"]);
  expect(Line.all[0]!.sent.slice(1)).toEqual([hint("Alex Rowe"), hint("Alex Rowe", "Nora Quill")]);

  Line.all[0]!.drop();
  sound.onPiece(PIECE);
  await wait();
  Line.all[1]!.open();
  expect(Line.all[1]!.sent).toEqual([hint("Alex Rowe", "Nora Quill"), PIECE]);
  stop();
  listenFor(["Alex Rowe"]);
  expect(Line.all[1]!.sent.at(-1)).toBe(GOODBYE);
});
