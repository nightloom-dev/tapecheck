/** What the browser takes from AssemblyAI's messages. */
export type Turn = { label: string; seconds: number; text: string; finished: boolean };

/** One recording may last this long. It protects the shared transcription budget. */
export const LONGEST_RECORDING = 20 * 60;

/** Turns too short to recognise a voice come without a speaker. The visitor can say who it was. */
export const NOBODY = "?";

/** A letter for a voice that was heard as somebody else. AssemblyAI counts from A and stops at J. */
export const freeLabel = (taken: string[]) => [..."ZYXWVUTSRQPONMLK"].find((letter) => !taken.includes(letter));

type Message = {
  type?: string;
  transcript?: string;
  speaker_label?: string | null;
  end_of_turn?: boolean;
  words?: { start?: number }[];
};

/** Reads one message. Times are counted from the start of the connection, so a second connection passes where it began,
 *  and its letters get a number, because it hears the voices anew: its "A" may be another person. */
export function readTurn(message: Message, connection: number, beganAt: number): Turn | null {
  const text = message.transcript?.trim();
  if (message.type !== "Turn" || !text) return null;
  const letter = message.speaker_label;
  const known = letter && /^[A-Z]$/.test(letter);
  return {
    label: known ? (connection > 1 ? `${letter}${connection}` : letter) : NOBODY,
    seconds: beganAt + (message.words?.[0]?.start ?? 0) / 1000,
    text,
    finished: message.end_of_turn === true,
  };
}
