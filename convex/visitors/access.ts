import { ConvexError, v } from "convex/values";

/** A random 256-bit key made in the browser. Whoever holds it is the visitor. */
export const visitorKey = v.string();

export function requireVisitor(key: string): string {
  if (!/^[0-9a-f]{64}$/.test(key)) throw new ConvexError({ kind: "visitor", message: "This browser has no valid visitor key." });
  return key;
}

/** Another visitor's row and a missing row look the same from outside. */
export function own<Row extends { visitor: string }>(row: Row | null, visitor: string): Row {
  if (row?.visitor !== visitor) throw new ConvexError({ kind: "missing", message: "This page does not exist or was erased." });
  return row;
}
