import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

async function ask(page: Page, name: string, sentence = "Trams should be free.") {
  await page.goto("/");
  await page.getByLabel("Who said it").fill(name);
  await page.getByLabel("What they said").fill(sentence);
  await page.getByRole("button", { name: "Check the tape" }).click();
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
  await expect(then.getByText("Host Host Person")).toBeVisible();
  // The link to the original arrives after the answer.
  await expect(then.getByRole("link", { name: "Listen at 1:00" })).toHaveAttribute("href", /^https:\/\/shows\.test\/night-line\/fares\.mp3/);

  // The steps and the rows move the same choice, also from the keyboard.
  await page.getByRole("button", { name: "Previous mention" }).press("Enter");
  await expect(page.getByRole("heading", { name: "Then 4 May 2019" })).toBeVisible();
  await expect(page.getByRole("radio").first()).toBeChecked();
  await page.getByRole("radio").first().press("ArrowDown");
  await expect(page.getByRole("heading", { name: "Then 11 Feb 2022" })).toBeVisible();
  await page.getByRole("button", { name: "Previous mention" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("1 of 2")).toBeVisible();
  // At the end the button keeps the focus and does nothing.
  await page.keyboard.press("Enter");
  await expect(page.getByText("1 of 2")).toBeVisible();
  await expect(page.getByRole("button", { name: "Previous mention" })).toBeFocused();
  await looksRight(page);

  await page.getByRole("link", { name: "New check" }).click();
  await page.getByRole("link", { name: /Alex Rowe.*Found/ }).click();
  await expect(page.getByRole("heading", { name: "Then 11 Feb 2022" })).toBeVisible();
});

test("words from an old interview keep their own date", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Who said it").fill("Alex Rowe");
  await page.getByLabel("What they said").fill("Trams should be free.");
  await page.getByLabel("When").fill("2024-05-20");
  await page.getByRole("button", { name: "Check the tape" }).click();
  await expect(page.getByRole("heading", { name: "Later 20 May 2024" })).toBeVisible();
  await expect(page.locator(".then:not([hidden])").getByText("2 years 3 months earlier")).toBeVisible();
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
  await expect(stranger.getByRole("heading", { name: "Check one sentence" })).toBeVisible();
  await stranger.close();
});

for (const [device, viewport] of [["a computer", { width: 1280, height: 800 }], ["a phone", { width: 390, height: 844 }]] as const) {
  test(`the sample works from start to finish on ${device}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await looksRight(page);
    await page.getByRole("button", { name: "Try the sample" }).click();
    await page.getByRole("button", { name: /^Check: .*it makes the app better/ }).click();
    const panel = page.getByRole("complementary", { name: "Check" });
    await expect(panel.getByRole("heading", { name: /^Then/ })).toBeVisible();
    await expect(panel.locator(".then:not([hidden])").getByText("Invented show, nothing to play.")).toBeVisible();
    await looksRight(page);

    // Escape goes back to the sentence, and the answer is still there.
    await page.keyboard.press("Escape");
    const found = page.getByRole("button", { name: /^Found: .*it makes the app better/ });
    await expect(found).toBeFocused();
    await found.press("Enter");
    await panel.getByRole("link", { name: "Open on a full page" }).click();
    await expect(page.getByText("Sample: invented people and shows")).toBeVisible();
    await expect(page.getByRole("heading", { name: /^Now/ })).toBeVisible();
    await looksRight(page);
  });
}
