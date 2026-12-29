import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

async function ask(page: Page, name: string, sentence = "Trams should be free.") {
  await page.goto("/");
  await expect(page.locator("form").getByText("Real checks left today: 2")).toBeVisible();
  await page.getByLabel("Who said it").fill(name);
  await page.getByLabel("What they said").fill(sentence);
  await page.getByRole("button", { name: "Check the sentence" }).click();
  await page.waitForURL("**/check/**");
}

/** Nothing sticks out sideways, and axe finds nothing wrong. */
async function looksRight(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(", ")}`)).toEqual([]);
}

test("a typed sentence gets the earlier words next to it", async ({ page }) => {
  await ask(page, "Alex Rowe");
  await expect(page.getByRole("heading", { name: "Then 11 Feb 2022" })).toBeVisible();
  const then = page.locator(".then:not([hidden])");
  await expect(then.getByText("A small fare is fair.").first()).toBeVisible();
  await expect(then.getByText("host Host Person")).toBeVisible();
  // The original is looked up when somebody wants to hear it.
  await expect(page.getByRole("button", { name: "Listen at 1:00" })).toBeVisible();
  await expect(then.getByRole("link", { name: "Episode fares-2022" })).toHaveAttribute("href", "https://archive.test/fares-2022?at=60");

  // The dates and the dots on the years move the same choice, the dates also from the keyboard.
  const [first, second] = [page.getByRole("radio").first(), page.getByRole("radio").nth(1)];
  await expect(page.getByRole("heading", { name: "2 earlier mentions" })).toBeVisible();
  await second.press("ArrowUp");
  await expect(page.getByRole("heading", { name: "Then 4 May 2019" })).toBeVisible();
  await expect(first).toBeChecked();
  await expect(first).toBeFocused();
  await first.press("ArrowDown");
  await expect(page.getByRole("heading", { name: "Then 11 Feb 2022" })).toBeVisible();
  await page.getByTitle("4 May 2019").click();
  await expect(first).toBeChecked();
  await looksRight(page);

  // The lines around the quote open under it and close again.
  const around = page.getByRole("button", { name: "Read around it" });
  await around.click();
  await expect(page.getByRole("region", { name: "The lines around it" })).toContainText("4 May 2019. Machine transcript, may contain errors.");
  await looksRight(page);
  await around.click();
  await expect(page.getByRole("region", { name: "The lines around it" })).toBeHidden();

  await page.getByRole("link", { name: "New check" }).click();
  await expect(page.getByLabel("Who said it")).toBeInViewport();
  await page.getByRole("link", { name: /Alex Rowe.*Found/ }).click();
  await expect(page.getByRole("heading", { name: "Then 11 Feb 2022" })).toBeVisible();
});

/** Seventy silent seconds, sent the way many podcast hosts do it: as a file to download, in pieces. */
async function serveEpisode(page: Page) {
  const rate = 8000;
  const size = 70 * rate;
  const file = Buffer.alloc(44 + size, 0x80);
  file.write("RIFF\0\0\0\0WAVEfmt ", 0, "latin1");
  file.writeUInt32LE(36 + size, 4);
  [16, 0x10001, rate, rate, 0x80001].forEach((value, index) => file.writeUInt32LE(value, 16 + index * 4));
  file.write("data", 36, "latin1");
  file.writeUInt32LE(size, 40);
  await page.route("https://shows.test/**", (route) => {
    const from = Number(/bytes=(\d+)/.exec(route.request().headers().range ?? "")?.[1] ?? 0);
    const headers = { "content-type": "binary/octet-stream", "accept-ranges": "bytes", "content-range": `bytes ${from}-${file.length - 1}/${file.length}` };
    return route.fulfill({ status: 206, headers, body: file.subarray(from) });
  });
}

test("the original plays on the page, from the moment of the quote", async ({ page }) => {
  await serveEpisode(page);
  await ask(page, "Alex Rowe");
  await page.getByRole("button", { name: "Listen at 1:00" }).click();
  const player = page.locator("audio");
  await expect(player).toBeFocused();
  await expect.poll(() => player.evaluate((audio: HTMLAudioElement) => audio.currentTime)).toBeGreaterThanOrEqual(60);
  await looksRight(page);
  // Another mention stops the sound.
  await page.getByRole("radio").first().press("Space");
  await expect(player).toHaveCount(0);
});

test("an original that does not play can be opened", async ({ page }) => {
  await page.route("https://shows.test/**", (route) => route.abort());
  await ask(page, "Alex Rowe");
  await page.getByRole("button", { name: "Listen at 1:00" }).click();
  await expect(page.getByRole("link", { name: "Open the audio file" })).toHaveAttribute("href", "https://shows.test/night-line/fares.mp3#t=60");
  await looksRight(page);
});

test("words from an old interview keep their own date", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Who said it").fill("Alex Rowe");
  await page.getByLabel("What they said").fill("Trams should be free.");
  await page.getByLabel("When").fill("2024-05-20");
  await page.getByRole("button", { name: "Check the sentence" }).click();
  await expect(page.getByRole("heading", { name: "Later 20 May 2024" })).toBeVisible();
  await expect(page.getByText("2 years 3 months earlier")).toBeVisible();
});

test("the visitor picks one of several people with the same name", async ({ page }) => {
  await ask(page, "Sam Lee");
  await expect(page.getByRole("heading", { name: "Which Sam Lee?" })).toBeVisible();
  await looksRight(page);
  await page.getByRole("button", { name: /Invented tram driver/ }).click();
  await expect(page.getByRole("heading", { name: "Then 11 Feb 2022" })).toBeVisible();
  await expect(page.getByText("Invented tram driver")).toBeVisible();
  await page.getByRole("button", { name: "Not this person" }).click();
  await expect(page.locator(".them")).toContainText("Invented chess teacher");
  await expect(page.getByRole("heading", { name: "Then 11 Feb 2022" })).toBeVisible();
});

test("an unknown name can be corrected in place", async ({ page }) => {
  await ask(page, "Alex Row");
  await expect(page.getByRole("heading", { name: "No podcasts with Alex Row" })).toBeVisible();
  await looksRight(page);
  await expect(page.getByLabel("What they said")).toHaveValue("Trams should be free.");
  await page.getByLabel("Who said it").fill("Alex Rowe");
  await page.getByRole("button", { name: "Check again" }).click();
  await expect(page.getByRole("heading", { name: "Then 11 Feb 2022" })).toBeVisible();
});

test("a check belongs to the browser that made it", async ({ page, browser }) => {
  await ask(page, "Alex Rowe");
  const stranger = await browser.newPage();
  await stranger.goto(page.url());
  await expect(stranger.getByRole("heading", { name: "Nothing to show" })).toBeVisible();
  await expect(stranger.getByText("Trams should be free.")).toBeHidden();
  await stranger.getByRole("link", { name: "Start a new check" }).click();
  await expect(stranger.getByRole("heading", { name: "You remember a sentence" })).toBeVisible();
  await stranger.close();
});

for (const [device, viewport] of [["a computer", { width: 1280, height: 800 }], ["a phone", { width: 390, height: 844 }]] as const) {
  test(`the sample works from start to finish on ${device}`, async ({ page }) => {
    test.setTimeout(60_000); // The interview plays twice, and axe reads five screens.
    await page.setViewportSize(viewport);
    await page.goto("/");
    await looksRight(page);
    // The form is a few blocks down, and the bar on top always leads to it.
    await expect(page.getByLabel("Who said it")).not.toBeInViewport();
    await page.getByRole("banner").getByRole("link", { name: "Start a check" }).click();
    await expect(page.getByRole("heading", { name: "Start a check" })).toBeInViewport();
    await page.getByRole("button", { name: "Play the sample" }).click();
    await page.getByRole("button", { name: /^Check: .*they make it better/ }).click();
    const panel = page.getByRole("complementary", { name: "Check" });
    await expect(panel.getByRole("heading", { name: /^Then/ })).toBeVisible();
    // Nobody can listen to an invented show.
    await expect(panel.getByRole("button", { name: /^Listen at/ })).toHaveCount(0);
    await expect(page.getByText("Sample: invented people and shows")).toBeVisible();
    await looksRight(page);

    // Both ways out lead to the sentence, and the answer is still there.
    const found = page.getByRole("button", { name: /^Found: .*they make it better/ });
    await page.keyboard.press("Escape");
    await expect(found).toBeFocused();
    await expect(found).toBeInViewport();
    await found.press("Enter");
    // On a phone the answer takes the place of the interview.
    await expect(page.getByRole("list", { name: "Interview" })).toBeVisible({ visible: viewport.width > 900 });
    await expect(panel.getByRole("heading", { name: /^Then/ })).toBeInViewport();
    await panel.getByRole("button", { name: "Close" }).click();
    await expect(found).toBeFocused();
    await looksRight(page);

    // One key checks the next sentence, so nobody has to look for it.
    await panel.getByRole("button", { name: /^Check the ne/ }).click();
    await expect(panel.getByRole("heading", { name: "4 earlier mentions" })).toBeHidden();
    await expect(panel.getByRole("heading", { name: /^(Then|Nothing earlier found)/ }).last()).toBeVisible();
    await page.keyboard.press("Escape");

    // The next time it plays from the start, and what was found before is gone.
    await page.getByRole("button", { name: "Play again" }).click();
    await expect(page.getByText("Replaying a sample interview.")).toBeVisible();
    await expect(found).toBeHidden();
    await expect(page.getByRole("button", { name: /^Check: .*they make it better/ })).toBeVisible();
    await expect(page.getByRole("button", { name: "Play again" })).toBeVisible({ timeout: 15_000 });
    await looksRight(page);
  });
}
