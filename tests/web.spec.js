import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#status")).toHaveText("Online");
});
test("desktop meal, trace, checkout, pushed tracking and cancellation", async ({
  page,
}) => {
  await page.getByText("Something spicy").click();
  await expect(page.locator("#cart")).toContainText("₹272");
  await page.locator("summary").first().click();
  await expect(page.locator(".trace")).toContainText("add_to_cart");
  await page.getByText("Yes, place order").click();
  await expect(page.locator("#cart")).toContainText("empty");
  await expect(page.locator(".tracking")).toContainText("Order accepted", {
    timeout: 5500,
  });
  await page.getByText("Track order").click();
  await page.getByText("Cancel order").click();
  await page.getByText("Yes, cancel").click();
  await expect(page.locator("#toast")).toContainText("cancelled");
});
test("mobile account, preferences, options and revision-aware edits", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("#account").click();
  await page.getByRole("button", { name: "Sign up" }).click();
  await page
    .locator("input[name=email]")
    .fill("mo" + crypto.randomUUID() + "@example.org");
  await page.locator("input[name=password]").fill("test-secret-12345");
  await page.locator("#signup button").click();
  await expect(page.locator("#avatar")).toHaveText("MO");
  await page.locator("#location").click();
  await page.locator("select[name=city]").selectOption("Pune");
  await page.locator("input[name=budget]").fill("400");
  await page.getByText("Save preferences").click();
  await expect(page.locator("#city")).toHaveText("Pune");
  await page
    .locator("textarea")
    .fill("order 10 paneer biryanis for the office");
  await page.locator("#send").click();
  await page.getByRole("button", { name: /Add Kadai/ }).click();
  await expect(page.locator("#countTop")).toHaveText("10");
  await page.locator("#cartBtn").click();
  await page.getByLabel("Remove one").click();
  await expect(page.locator("#countTop")).toHaveText("9");
  await page.getByText("Review order").click();
  await page.getByText("Yes, place order").click();
  await expect(page.getByText("Yes, confirm ₹2052")).toBeVisible();
  await page.getByText("Not now").click();
  await expect(page.locator("#conversation")).toContainText(
    "Nothing was placed",
  );
});
test("shared cart contribution updates the host over SSE", async ({
  page,
  browser,
}) => {
  await page.getByLabel("Group order").click();
  await page.getByText("Create invite link").click();
  const url = await page.getByLabel("Group link").inputValue();
  await page.getByLabel("Close", { exact: true }).click();
  const friend = await browser.newPage();
  await friend.goto(url);
  await friend.locator("#filterGroup input").fill("dosa");
  await friend.getByRole("button", { name: "Search" }).click();
  await friend
    .getByRole("button", { name: "Add", exact: true })
    .first()
    .click();
  await expect(friend.locator("#added")).toContainText("host");
  await expect(page.locator("#count")).toHaveText("1");
  await expect(friend.locator("#count")).toHaveText("0");
  await friend.close();
});
