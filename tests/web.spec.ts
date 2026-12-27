import { test, expect } from "@playwright/test";

test("landing page exposes only the Order food CTA and navigates to /order", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Order food" }).click();
  await expect(page).toHaveURL(/\/order$/);
  await expect(page.locator("#status")).toHaveText("Online", {
    timeout: 15_000,
  });
});

test.describe("ordering workspace", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/order");
    await expect(page.locator("#status")).toHaveText("Online", {
      timeout: 15_000,
    });
  });

test("desktop meal, trace, checkout, pushed tracking and cancellation", async ({
  page,
}) => {
  await page.getByText("Something spicy").click();
  await expect(page.locator("#cart")).toContainText("₹272", {
    timeout: 15_000,
  });
  await page.locator("summary").first().click();
  await expect(page.locator(".trace")).toContainText("add_to_cart");
  await page.getByRole("button", { name: "Yes, place order" }).click();
  await expect(page.locator("#cart")).toContainText("empty", {
    timeout: 15_000,
  });
  await expect(page.locator(".tracking")).toContainText("Order accepted", {
    timeout: 15_000,
  });
  await page.getByRole("button", { name: "Track order" }).click();
  await page.getByRole("button", { name: "Cancel order" }).click();
  await page.getByRole("button", { name: "Yes, cancel" }).click();
  await expect(page.locator("#toast")).toContainText("cancelled", {
    timeout: 10_000,
  });
});

test("mobile account, preferences, options and revision-aware edits", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("#account").click();
  await page.getByRole("button", { name: "Sign up" }).click();
  await page
    .locator("input[name=email]")
    .fill(`mo${crypto.randomUUID()}@example.org`);
  await page.locator("input[name=password]").fill("test-secret-12345");
  await page.locator("#signup button[type=submit]").click();
  await expect(page.locator("#avatar")).toHaveText("MO", { timeout: 15_000 });
  await page.locator("#location").click();
  await page.locator("select[name=city]").selectOption("Pune");
  await page.locator("input[name=budget]").fill("400");
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect(page.locator("#city")).toHaveText("Pune", { timeout: 15_000 });
  await page
    .locator("textarea")
    .fill("order 10 paneer biryanis for the office");
  await page.locator("#send").click();
  await page.getByRole("button", { name: /Add Kadai/ }).click({
    timeout: 15_000,
  });
  await expect(page.locator("#countTop")).toHaveText("10", { timeout: 15_000 });
  await page.locator("#cartBtn").click();
  await page.getByLabel("Remove one").click();
  await expect(page.locator("#countTop")).toHaveText("9", { timeout: 15_000 });
  await page.getByRole("button", { name: "Review order" }).click();
  await page.getByRole("button", { name: "Yes, place order" }).click({
    timeout: 15_000,
  });
  await expect(
    page.getByRole("button", { name: "Yes, confirm ₹2052" }),
  ).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Not now" }).click();
  await expect(page.locator("#conversation")).toContainText(
    "Nothing was placed",
    { timeout: 15_000 },
  );
});

test("shared cart contribution updates the host over SSE", async ({
  page,
  browser,
}) => {
  await page.getByLabel("Group order").click();
  await page.getByRole("button", { name: "Create invite link" }).click();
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
  await expect(friend.locator("#added")).toContainText("host", {
    timeout: 15_000,
  });
  await expect(page.locator("#count")).toHaveText("1", { timeout: 15_000 });
  await expect(friend.locator("#count")).toHaveText("0");
  await friend.close();
});
});
