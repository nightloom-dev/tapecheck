import type { Id } from "../../convex/_generated/dataModel";

export function Check({ check }: { check: Id<"checks"> }) {
  return <main>{check}</main>;
}
