import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { visitorKey } from "../visitor";
import { usedUp } from "./messages";

export const useBudget = () => useQuery(api.checks.checks.budget, { visitorKey });

/** How many real checks today still has, or when there will be more. Keeps its line while the answer is on its way. */
export function ChecksLeft() {
  const budget = useBudget();
  return <span className="mute">{!budget ? "\u00a0" : budget.left ? `Real checks left today: ${budget.left}` : usedUp(budget.back)}</span>;
}
