import { test, expect } from "@playwright/test";
test("local source to approval, replacement, and reset", async ({ page }) => {
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Use an example").click();
  await btn("Review request").focus();
  await page.keyboard.press("Enter");
  const row = (key: string) => page.locator('[data-key="' + key + '"]');
  await row("website").getByText("Approve", { exact: true }).click();
  await btn("checklist").click();
  const preview = page.getByTestId("preview");
  await expect(preview).toContainText("S1");
  const payment = row("payment");
  await payment.locator("summary").click();
  await payment
    .getByLabel("Client reply")
    .fill("Please integrate a gateway for online card payments.");
  await payment.getByLabel("Payment method").selectOption("online");
  await payment.getByText("Save reply").click();
  await row("payment.gateway").getByText("Approve", { exact: true }).click();
  await expect(preview).toContainText("gateway");
  await payment.locator("summary").click();
  await payment.getByLabel("Client reply").fill("Pay at pickup only.");
  await payment.getByLabel("Payment method").selectOption("pickup");
  page.on("dialog", (d) => d.accept());
  await payment.getByText("Save reply").click();
  await expect(preview).not.toContainText("gateway");
  await expect(preview).toContainText("S1");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await btn("New request").click();
  await page.getByLabel("Client request").fill("Build a clinic website.");
  await btn("Review request").click();
  await btn("checklist").click();
  await expect(preview).toContainText("Nothing to copy");
});
