import type { Id } from "../convex/_generated/dataModel";
import { usePath } from "./router";
import { Check } from "./screens/Check";
import { Home } from "./screens/Home";
import { Listen } from "./screens/Listen";

export function App() {
  const [, screen, id] = usePath().split("/");
  if (screen === "listen" && id) return <Listen key={id} recording={id as Id<"recordings">} />;
  if (screen === "check" && id) return <Check key={id} check={id as Id<"checks">} />;
  return <Home />;
}
