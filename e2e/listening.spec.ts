import { expect, type Page, test, type WebSocketRoute } from "@playwright/test";

/** Speaks for AssemblyAI. The test says the words, the page sends whatever its microphone hears. */
async function transcription(page: Page) {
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

test("words appear while people speak, and survive a broken connection", async ({ page }) => {
  const service = await transcription(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Microphone" }).click();
  await page.waitForURL("**/listen/**");
  await expect.poll(service.pieces).toBeGreaterThan(5);

  service.say("A", "Should trams", 0, false);
  await expect(page.getByText("Should trams")).toBeVisible();
  service.say("A", "Should trams be free?", 0);
  service.say("B", "Trams should always be free for everyone.", 1);
  await expect(page.getByText("Trams should always be free for everyone.").first()).toBeVisible();

  await service.sockets[0]!.close({ code: 1011 });
  await expect.poll(() => service.sockets.length).toBe(2);
  service.say("A", "And after the break?", 0);
  await expect(page.getByText("And after the break?")).toBeVisible();

  await page.getByRole("button", { name: "Stop" }).click();
  await page.reload();
  await expect(page.getByText("Should trams be free?")).toBeVisible();
  await expect(page.getByText("And after the break?")).toBeVisible();
});
