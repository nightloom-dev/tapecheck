/// <reference types="vite/client" />

/** Not in TypeScript's own list yet, and only in Chrome and Edge. */
declare class CaptureController extends EventTarget {
  setFocusBehavior(behavior: "focus-captured-surface" | "no-focus-change"): void;
}
