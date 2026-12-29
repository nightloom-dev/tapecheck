import { ConvexError } from "convex/values";
import type { Doc } from "../../convex/_generated/dataModel";
import { readersMoment } from "../../core/dates";
import { SoundError, type SoundProblem } from "../audio/sound";

const SOUND: Record<SoundProblem, string> = {
  "silent-tab": "That tab was shared without its sound. Try again, choose a tab and turn on “Also share tab audio”.",
  refused: "The browser did not give access to the sound. Nothing was recorded.",
  "no-device": "No working microphone was found.",
  unreadable: "This file cannot be played in your browser. Try MP3, M4A or WAV.",
};

const minutes = (milliseconds: number) => {
  const count = Math.max(1, Math.ceil(milliseconds / 60_000));
  return count < 90 ? `${count} minute${count === 1 ? "" : "s"}` : `${Math.round(count / 60)} hours`;
};

/** `back` is when there will be more, if that is known. */
export const usedUp = (back: number | null | undefined) =>
  `No real checks left. They run on a small shared budget. ${back ? `There will be more on ${readersMoment(back)}. ` : ""}The sample interview works now.`;

/** Says what went wrong and what to do about it. */
export function explain(error: unknown): string {
  if (error instanceof SoundError) return SOUND[error.problem];
  const data = error instanceof ConvexError ? (error.data as { kind?: string; field?: string; retryAfter?: number; back?: number | null }) : {};
  if (data.kind === "input")
    return { name: "Type the person's full name.", date: "Pick the day it was said. It cannot be in the future." }[data.field ?? ""] ?? "Type one sentence, up to 600 characters.";
  if (data.kind === "limit") return `You have reached the limit for now. Try again in ${minutes(data.retryAfter ?? 0)}.`;
  if (data.kind === "credits") return usedUp(data.back);
  if (data.kind === "busy") return "Other checks are running right now. Try again in a minute.";
  if (data.kind === "unnamed") return "Name the speaker first. The search needs a full name.";
  if (data.kind === "transcription") return "Transcription is not available right now. You can still type a sentence.";
  if (data.kind === "missing") return "This page is no longer here. Everything is erased after 24 hours, and only the browser that made it can open it.";
  return "Something went wrong on our side. Try again.";
}

const CHECK_NAMES = {
  finding: "Checking",
  asking: "Needs your answer",
  searching: "Checking",
  reading: "Checking",
  done: "Found",
  nothing: "Nothing found",
  failed: "Stopped",
} as const;

/** What the state of a check is called in lists. */
export const checkName = ({ stage, failure }: Pick<Doc<"checks">, "stage" | "failure">) => (failure === "person" ? "Not found" : CHECK_NAMES[stage]);

export const mentionsFound = (count: number) => (count === 1 ? "1 earlier mention" : `${count} earlier mentions`);
