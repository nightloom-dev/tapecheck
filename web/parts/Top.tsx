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
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M2 1v13h12V1" />
        </svg>
        TapeCheck
      </a>
      {sample && <p className="small mute">Sample: invented people and shows</p>}
      <nav className="acts">{children}</nav>
    </header>
  );
}

export function Foot() {
  return (
    <footer className="foot mute">
      <p>TapeCheck shows both statements. You decide.</p>
      <p>Machine transcript, may contain errors. Listen to the original.</p>
    </footer>
  );
}
