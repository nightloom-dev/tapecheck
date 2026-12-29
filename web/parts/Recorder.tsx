import type { ReactNode } from "react";

/** The one object of the app, the same on every screen: the years on top, then and now next to each other, the keys below.
 *  Whatever a check has to say before it has an answer stands in the place where the earlier words will be. */
export const Recorder = ({ years, keys, children }: { years: ReactNode; keys?: ReactNode; children: ReactNode }) => (
  <div className="recorder">
    {years}
    <div className="bays">{children}</div>
    {keys && <div className="bank">{keys}</div>}
  </div>
);
