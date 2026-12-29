import type { Source } from "../audio/sound";
import type { IconName } from "./icons";

/** The three ways to let the app hear an interview. */
export const WAYS: { source: Source; icon: IconName; name: string; note: string; about: string }[] = [
  { source: "tab", icon: "tab", name: "Browser tab", note: "Playing now", about: "An interview that plays in another tab of this browser." },
  { source: "microphone", icon: "mic", name: "Microphone", note: "In the room", about: "A podcast, a talk or a TV in the room." },
  { source: "file", icon: "file", name: "Audio file", note: "A recording", about: "A recording saved on this device." },
];
