import { type ReactNode, useEffect } from "react";
import { to } from "../router";

/** The bar every screen starts with. `title` also names the browser tab. */
export function Top({ title, sample, children }: { title?: string; sample?: boolean; children?: ReactNode }) {
  useEffect(() => {
    document.title = title ? `${title} · TapeCheck` : "TapeCheck";
  }, [title]);
  return (
    <header className="top">
      <a className="logo" {...to("/")}>
        <svg viewBox="0 0 32 21" aria-hidden="true">
          <path fillRule="evenodd" d="M3 0h26a3 3 0 0 1 3 3v15a3 3 0 0 1-3 3H3a3 3 0 0 1-3-3V3a3 3 0 0 1 3-3zm7 6a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zm12 0a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9z" />
        </svg>
        TapeCheck
      </a>
      {sample && <p className="note">Sample: invented people and shows</p>}
      <nav aria-label="Main">{children}</nav>
    </header>
  );
}

export function Foot() {
  return (
    <footer className="foot">
      <p>TapeCheck shows both statements. You decide.</p>
      <p>Machine transcript, may contain errors. Listen to the original.</p>
    </footer>
  );
}
