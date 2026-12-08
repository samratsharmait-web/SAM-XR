import { test, expect } from "@playwright/test";
test("search, lens, compare, map and responsive layouts", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /^Go beyond\s+the obvious\.$/ }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page
    .getByRole("textbox", { name: "Search query", exact: true })
    .fill("Python FastAPI");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(
    page.getByText(
      "Illustrative demo data. No live web search has been performed.",
    ),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "SAM-XR Lens", exact: true })
    .selectOption("Beginner Explanation");
  await expect(
    page.getByText("This is a demonstration of a beginner explanation", {
      exact: false,
    }),
  ).toBeVisible();
  await page
    .getByRole("textbox", { name: "Follow-up question" })
    .fill("What are the trade-offs?");
  await page.getByRole("button", { name: "Send follow-up" }).click();
  await expect(
    page.getByText("Your follow-up is", { exact: false }),
  ).toBeVisible();
  await page
    .getByRole("checkbox", {
      name: "Compare Python FastAPI: A starting point",
      exact: true,
    })
    .check();
  await page
    .getByRole("checkbox", {
      name: "Compare Python FastAPI: Research and evidence",
      exact: true,
    })
    .check();
  await page
    .getByRole("button", { name: "Compare sources", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Source Compare" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close dialog" }).click();
  await page.getByRole("button", { name: "Map", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Search Map", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByRole("link", { name: "Images", exact: true }).click();
  await expect(page.getByText("A new way to look is coming.")).toBeVisible();
});
test("account and workspace note persist", async ({ page }) => {
  await page.goto("/register");
  await page.getByLabel("Your name", { exact: true }).fill("Browser QA");
  await page
    .getByLabel("Email address", { exact: true })
    .fill(
      `qa-${Date.now()}-${Math.random().toString(16).slice(2)}@example.com`,
    );
  await page
    .getByLabel("Password", { exact: true })
    .fill("Browser-fixture-only-123");
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Your space, Browser." }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "New workspace", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByLabel("Name", { exact: true })
    .fill("QA research");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "QA research", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Add an item", exact: true }).click();
  await page.getByLabel("Title", { exact: true }).fill("A persistent note");
  await page
    .getByLabel("Note", { exact: true })
    .fill("Saved through the real browser interface.");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.reload();
  await expect(
    page.getByText("Saved through the real browser interface."),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
