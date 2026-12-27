import { ConvexError, v } from "convex/values";
import { DAY } from "../../core/dates";

/** A random 256-bit key made in the browser. Whoever holds it is the visitor. */
export const visitorKey = v.string();

export function requireVisitor(key: string): string {
  if (!/^[0-9a-f]{64}$/.test(key)) throw new ConvexError({ kind: "visitor", message: "This browser has no valid visitor key." });
  return key;
}

const FIRST_YEAR = Date.UTC(1950, 0, 1);

/** The day something was said. A day ahead is allowed, because the visitor's today can be tomorrow here. */
export function requireDay(date: number): number {
  if (!(date >= FIRST_YEAR && date < Date.now() + DAY)) throw new ConvexError({ kind: "input", field: "date" });
  return date;
}

/** Another visitor's row and a missing row look the same from outside. */
export function own<Row extends { visitor: string }>(row: Row | null, visitor: string): Row {
  if (row?.visitor !== visitor) throw new ConvexError({ kind: "missing", message: "This page does not exist or was erased." });
  return row;
}
