import { ConvexError } from "convex/values";
import { Component, type ReactNode } from "react";
import type { Id } from "../convex/_generated/dataModel";
import { explain } from "./parts/messages";
import { Top } from "./parts/Top";
import { to, usePath } from "./router";
import { Check } from "./screens/Check";
import { Home } from "./screens/Home";
import { Listen } from "./screens/Listen";

export function App() {
  const path = usePath();
  const [, screen, id] = path.split("/");
  return (
    <Catch key={path}>
      {screen === "listen" && id ? <Listen recording={id as Id<"recordings">} /> : screen === "check" && id ? <Check check={id as Id<"checks">} /> : <Home />}
    </Catch>
  );
}

/** Queries throw while a screen is drawn: most often the page is erased, belongs to another browser or never existed. */
class Catch extends Component<{ children: ReactNode }, { error: unknown }> {
  override state: { error: unknown } = { error: null };
  static getDerivedStateFromError = (error: unknown) => ({ error });
  override render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <>
        <Top title="Not here" />
        <main>
          <div className="title">
            <h1>Nothing to show</h1>
            <p role="alert">{explain(error instanceof ConvexError ? error : new ConvexError({ kind: "missing" }))}</p>
          </div>
          <div className="state">
            <a className="btn first" {...to("/#start")}>
              Start a new check
            </a>
          </div>
        </main>
      </>
    );
  }
}
