import { useState } from "react";
import { explain } from "./messages";

/** Runs one request at a time and keeps what went wrong in words. */
export function useTask() {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const run = async (task: () => Promise<unknown>) => {
    setBusy(true);
    setProblem("");
    try {
      await task();
    } catch (error) {
      setProblem(explain(error));
    } finally {
      setBusy(false);
    }
  };
  return { busy, problem, run, reset: () => setProblem("") };
}
