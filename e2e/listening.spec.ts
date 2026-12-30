import { expect, test } from "@playwright/test";
import { startListening } from "./transcription";

test("words appear while people speak, and survive a broken connection", async ({ page }) => {
  const service = await startListening(page);
  await expect.poll(service.pieces).toBeGreaterThan(5);

  service.say("A", "Should trams", 0, false);
  await expect(page.getByText("Should trams")).toBeVisible();
  service.say("A", "Should trams be free?", 0);
  service.say("B", "Trams should always be free for everyone.", 1);
  await expect(page.getByText("Trams should always be free for everyone.").first()).toBeVisible();

  service.say("A", "Half of a", 2, false);
  await expect(page.getByText("Half of a")).toBeVisible();
  await service.sockets[0]!.close({ code: 1011 });
  await expect.poll(() => service.sockets.length).toBe(2);
  service.say("A", "And after the break?", 0);
  await expect(page.getByText("And after the break?")).toBeVisible();

  await page.getByRole("button", { name: "Stop" }).click();
  await page.reload();
  await expect(page.getByText("Should trams be free?")).toBeVisible();
  await expect(page.getByText("Half of a")).toBeVisible();
  await expect(page.getByText("And after the break?")).toBeVisible();
});

test("words heard from the wrong voice are not given to that person", async ({ page }) => {
  const service = await startListening(page);
  await expect.poll(service.pieces).toBeGreaterThan(5);
  service.say("A", "Are you happy with the fares?", 0);
  service.say("B", "I am not.", 1);
  service.say("A", "No, trams should be free.", 2);
  await page.getByRole("button", { name: "Check: No, trams should be free." }).click();
  const panel = page.getByRole("complementary", { name: "Check" });
  await expect(panel.getByRole("heading", { name: "Who said this?" })).toBeVisible();
  await panel.getByRole("button", { name: "Voice A" }).click();
  // What was typed for one voice does not become the name of another.
  await panel.getByRole("textbox", { name: /^Voice A/ }).fill("Nora Quill");
  await panel.getByLabel("Said by").selectOption("Voice B");
  await expect(panel.getByRole("textbox", { name: /^Voice B/ })).toHaveValue("");
  await panel.getByRole("textbox", { name: /^Voice B/ }).fill("Alex Rowe");
  await panel.getByRole("button", { name: "Save and check" }).click();
  await expect(panel.getByRole("heading", { name: "Then 11 Feb 2022" })).toBeVisible();

  // The mistake can also be corrected later, and then the answer is no longer shown as theirs.
  await panel.getByLabel("Said by").selectOption("Voice A");
  await expect(panel.getByRole("heading", { name: "Who is Voice A?" })).toBeVisible();
  await panel.getByLabel("Said by").selectOption("Alex Rowe");
  await expect(panel.getByRole("heading", { name: "Then 11 Feb 2022" })).toBeVisible();
});

test("a sentence said out loud is checked next to the interview", async ({ page }) => {
  const service = await startListening(page);
  await expect.poll(service.pieces).toBeGreaterThan(5);
  service.say("A", "What do you think?", 0);
  service.say("B", "Good question. Trams should always be free.", 1);

  // A mark that arrives late does not wipe a name that is being typed.
  await page.getByRole("button", { name: /^Check: Good question/ }).click();
  await page.getByRole("textbox", { name: /^Voice B/ }).fill("Alex");
  await expect(page.locator("mark")).toBeVisible();
  await expect(page.getByRole("textbox", { name: /^Voice B/ })).toHaveValue("Alex");

  // The marked half takes the place of the whole line, and a voice needs a name before the search.
  await expect(page.getByRole("button", { name: "Open now: Trams should always be free." })).toBeVisible();
  const panel = page.getByRole("complementary", { name: "Check" });
  await expect(panel.getByRole("heading", { name: "Who is Voice B?" })).toBeVisible();
  await panel.getByLabel(/^Recorded on/).fill("2024-05-20");
  await panel.getByRole("textbox", { name: /^Voice B/ }).fill("Alex Rowe");
  await panel.getByRole("button", { name: "Save and check" }).click();

  await expect(panel.getByRole("heading", { name: "Then 11 Feb 2022" })).toBeVisible();
  await expect(panel.getByRole("heading", { name: "Later 20 May 2024" })).toBeVisible();
  await expect(panel.getByText("0:01, Alex Rowe")).toBeVisible();
  await expect(page.getByRole("button", { name: "Open now: Trams should always be free." })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".lines").getByTitle("Alex Rowe")).toBeVisible();
  // From now on the transcription listens for that name.
  await expect.poll(service.names).toEqual(["Alex Rowe"]);

  // The address remembers the sentence.
  await page.reload();
  await expect(panel.getByRole("heading", { name: "Then 11 Feb 2022" })).toBeVisible();
});

test("a shared tab is heard while the visitor stays here", async ({ page }) => {
  // A test cannot click in the browser's own window, so this stands in for it and shares a tab with one tone.
  await page.addInitScript(() => {
    const focus = new WeakMap<object, string>();
    CaptureController.prototype.setFocusBehavior = function (behavior) {
      focus.set(this, behavior);
    };
    navigator.mediaDevices.getDisplayMedia = async (options) => {
      const { controller, video } = options as { controller: object; video: MediaTrackConstraints };
      Object.assign(window, { asked: { focus: focus.get(controller), first: video.displaySurface } });
      const context = new AudioContext();
      const sound = context.createMediaStreamDestination();
      const tone = context.createOscillator();
      tone.connect(sound);
      tone.start();
      const picture = document.createElement("canvas");
      picture.getContext("2d");
      return new MediaStream([...sound.stream.getTracks(), ...picture.captureStream().getTracks()]);
    };
  });
  const service = await startListening(page, "Browser tab");
  await expect.poll(service.pieces).toBeGreaterThan(5);
  expect(await page.evaluate(() => (window as unknown as { asked: object }).asked)).toEqual({ focus: "no-focus-change", first: "browser" });
  service.say("A", "Welcome to the show.", 0);
  await expect(page.getByText("Welcome to the show.")).toBeVisible();
});
