import type { Page, WebSocketRoute } from "@playwright/test";

/** Speaks for AssemblyAI. The test says the words, the page sends whatever its microphone hears. */
export async function transcription(page: Page) {
  const sockets: WebSocketRoute[] = [];
  let pieces = 0;
  await page.routeWebSocket(/streaming\.assemblyai\.com/, (socket) => {
    sockets.push(socket);
    socket.onMessage((message) => {
      if (typeof message !== "string") pieces += 1;
      else if (JSON.parse(message).type === "Terminate") void socket.close({ code: 1000 });
    });
  });
  const say = (label: string, text: string, turn_order: number, end_of_turn = true) =>
    sockets.at(-1)!.send(JSON.stringify({ type: "Turn", turn_order, end_of_turn, speaker_label: label, transcript: text, words: [{ start: turn_order * 1000 }] }));
  return { sockets, say, pieces: () => pieces };
}

export async function startListening(page: Page, way: "Microphone" | "Browser tab" = "Microphone") {
  const service = await transcription(page);
  await page.goto("/");
  await page.getByRole("button", { name: way }).click();
  await page.waitForURL("**/listen/**");
  return service;
}
