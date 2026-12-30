import { expect, test } from "@playwright/test";
import { looksRight } from "./looks";

for (const [device, viewport] of [["a computer", { width: 1280, height: 800 }], ["a phone", { width: 390, height: 844 }]] as const) {
  test(`the ready sample opens without any service on ${device}, also from the keyboard`, async ({ page, baseURL }) => {
    const elsewhere: string[] = [];
    const note = (address: string) => /^(data|blob):/.test(address) || new URL(address).host === new URL(baseURL!).host || elsewhere.push(address);
    page.on("request", (request) => note(request.url()));
    page.on("websocket", (socket) => note(socket.url()));
    await page.setViewportSize(viewport);
    await page.goto("/sample");

    // The first answer is open already.
    const panel = page.getByRole("complementary", { name: "Check" });
    await expect(panel.getByRole("heading", { name: "Then 14 Mar 2021" })).toBeVisible();
    await expect(panel.getByRole("heading", { name: "4 earlier mentions" })).toBeVisible();
    await expect(page.getByText("Sample: invented people and shows")).toBeVisible();
    await expect(page.getByRole("list", { name: "Interview" })).toBeVisible({ visible: viewport.width > 900 });
    await looksRight(page);
    await page.getByRole("radio", { checked: true }).press("ArrowDown");
    await expect(panel.getByRole("heading", { name: "Then 2 Jun 2023" })).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: /^Found: .*they make it better/ })).toBeFocused();
    // Only the sentences that have an answer can be picked.
    await expect(page.locator(".lines").getByRole("button")).toHaveCount(3);
    await expect(panel.getByText("any other line can be checked too")).toHaveCount(0);
    await looksRight(page);

    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: /^Check: Per-order pay/ })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(panel.getByRole("heading", { name: "Then 21 Aug 2022" })).toBeVisible();
    await panel.getByRole("button", { name: /^Check the next/ }).press("Enter");
    await expect(panel.getByRole("heading", { name: "Then 2 Jun 2023" })).toBeVisible();
    await expect(panel.getByRole("button", { name: /^Check the next/ })).toHaveAttribute("aria-disabled", "true");
    await looksRight(page);

    // The address leads to the same sentence.
    await page.reload();
    await expect(panel.getByRole("heading", { name: "Then 2 Jun 2023" })).toBeVisible();
    await expect(page.getByText("The warehouses are the company. Take them away and we are a website.").first()).toBeVisible();
    expect(elsewhere).toEqual([]);
  });
}

test("the ready sample leads to the one that plays", async ({ page }) => {
  await page.goto("/sample");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Play it live" }).click();
  await page.waitForURL("**/listen/**");
  await expect(page.getByText("Replaying a sample interview.")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Check: .*they make it better/ })).toBeVisible();
});
