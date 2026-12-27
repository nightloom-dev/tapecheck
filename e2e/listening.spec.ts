import { expect, test } from "@playwright/test";
import { turnOnMicrophone } from "./transcription";

test("words appear while people speak, and survive a broken connection", async ({ page }) => {
  const service = await turnOnMicrophone(page);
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

test("a sentence said out loud is checked next to the interview", async ({ page }) => {
  const service = await turnOnMicrophone(page);
  await expect.poll(service.pieces).toBeGreaterThan(5);
  service.say("A", "What do you think?", 0);
  service.say("B", "Good question. Trams should always be free.", 1);

  // The marked half has its own button, and a voice needs a name before the search.
  await page.getByRole("button", { name: "Check: Trams should always be free." }).click();
  const panel = page.getByRole("complementary", { name: "Check" });
  await expect(panel.getByRole("heading", { name: "Who is Voice B?" })).toBeVisible();
  await panel.getByLabel(/^Recorded on/).fill("2024-05-20");
  await panel.getByRole("textbox", { name: /^Voice B/ }).fill("Alex Rowe");
  await panel.getByRole("button", { name: "Save and check" }).click();

  await expect(panel.getByRole("heading", { name: "Then 11 Feb 2022" })).toBeVisible();
  await expect(panel.getByText(/^Later, Alex Rowe at/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Found: Trams should always be free." })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".lines").getByText("Alex Rowe")).toBeVisible();

  // The full page leads back to the same sentence.
  await panel.getByRole("link", { name: "Open on a full page" }).click();
  await expect(page.getByRole("heading", { name: "Alex Rowe", level: 1 })).toBeVisible();
  await page.getByRole("link", { name: "Back to the interview" }).click();
  await expect(panel.getByRole("heading", { name: "Then 11 Feb 2022" })).toBeVisible();
});
