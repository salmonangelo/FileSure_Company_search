import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR =
  "C:\\Users\\Asus\\.gemini\\antigravity\\brain\\d0f57c91-853d-469e-be88-a138bd618da2";

function screenshotPath(filename: string): string {
  mkdirSync(SCREENSHOT_DIR, { recursive: true });
  return join(SCREENSHOT_DIR, filename);
}

async function assertNoHorizontalOverflow(page: import("@playwright/test").Page): Promise<void> {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
}

async function tabToLocator(
  page: import("@playwright/test").Page,
  predicate: () => Promise<boolean>,
  maxTabs = 80
): Promise<boolean> {
  for (let i = 0; i < maxTabs; i += 1) {
    if (await predicate()) {
      return true;
    }
    await page.keyboard.press("Tab");
  }
  return predicate();
}

test.describe("Desktop corporate search flows", () => {
  test.beforeEach(async ({ page, context }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "Desktop project only");
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/");
    await expect(
      page.getByText("Search by company name, former name, CIN, or LLPIN.")
    ).toBeVisible();
  });

  test("discovery state renders search bar, helper text, and 3 example chips without overflow", async ({
    page,
  }) => {
    await expect(page.getByRole("button", { name: /Exact CIN/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Former Name/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Typo Rescue/i })).toBeVisible();
    // Discovery displays real corpus facet counts (not zeros) and supports filter-only browsing
    const activeBox = page.locator("aside").getByRole("checkbox", { name: /^Active/i });
    await expect(page.locator("aside")).toContainText("339");
    await assertNoHorizontalOverflow(page);

    await page.screenshot({
      path: screenshotPath("desktop-discovery.png"),
      fullPage: true,
    });

    await activeBox.check();
    await expect(
      page.getByRole("list", { name: "Search results" }).getByRole("listitem").first()
    ).toBeVisible();
    await activeBox.uncheck();
    await expect(page.getByRole("button", { name: /Exact CIN/i })).toBeVisible();
  });

  test("keyboard-only flow: '/' focus, former-name highlight, Tab/Space filter hiding, Enter recovery, and keyboard CIN copy", async ({
    page,
  }) => {
    const searchInput = page.getByRole("searchbox", {
      name: /Search by company name, former name, CIN, or LLPIN/i,
    });

    // Blur input via body click, then focus using '/' keyboard shortcut
    await page.locator("header").click();
    await expect(searchInput).not.toBeFocused();
    await page.keyboard.press("/");
    await expect(searchInput).toBeFocused();

    // Type former-name query purely via keyboard
    await page.keyboard.type("Everline Foods Pvt Ltd");
    await page.keyboard.press("Enter");

    const resultList = page.getByRole("list", { name: "Search results" });
    await expect(resultList).toBeVisible();
    const firstCard = resultList.getByRole("listitem").first();
    await expect(firstCard).toContainText("Quillon Agro India Private Limited");
    await expect(firstCard).toContainText("Formerly:");
    await expect(firstCard).toContainText("Everline Foods Pvt Ltd");
    await expect(firstCard.locator("mark").first()).toContainText("Everline");

    // Tab to the Copy CIN button and activate with Enter
    const copyButton = firstCard.getByRole("button", {
      name: /Copy CIN U91543WB1991PTC100411/i,
    });
    const reachedCopy = await tabToLocator(page, () =>
      copyButton.evaluate((el) => document.activeElement === el)
    );
    expect(reachedCopy).toBe(true);
    await page.keyboard.press("Enter");
    await expect(
      firstCard.getByRole("button", { name: /CIN U91543WB1991PTC100411 copied/i })
    ).toContainText("Copied");
    await expect(
      page.locator('[aria-live="polite"]').filter({ hasText: /copied to clipboard/i })
    ).toContainText("CIN U91543WB1991PTC100411 copied to clipboard");

    // Tab to Maharashtra state checkbox inside desktop FilterRail and press Space
    const maharashtraCheckbox = page
      .locator("aside")
      .getByRole("checkbox", { name: /Maharashtra/i });
    const reachedFilter = await tabToLocator(page, () =>
      maharashtraCheckbox.evaluate((el) => document.activeElement === el)
    );
    // Shift+Tab fallback in case FilterRail precedes result card in DOM order
    if (!reachedFilter) {
      await page.locator("header").focus();
      await searchInput.focus();
      const foundViaShift = await (async () => {
        for (let i = 0; i < 80; i += 1) {
          if (await maharashtraCheckbox.evaluate((el) => document.activeElement === el)) {
            return true;
          }
          await page.keyboard.press("Tab");
        }
        return false;
      })();
      expect(foundViaShift).toBe(true);
    }
    await page.keyboard.press("Space");

    // Verify hidden-by-filters recovery UI
    await expect(page.getByText(/hidden by your filters/i)).toBeVisible();
    await page.screenshot({
      path: screenshotPath("desktop-hidden-recovery.png"),
      fullPage: true,
    });

    // Activate "Show all matches" via keyboard Enter
    const showAllBtn = page.getByRole("button", { name: "Show all matches" });
    const reachedRecovery = await tabToLocator(page, () =>
      showAllBtn.evaluate((el) => document.activeElement === el)
    );
    expect(reachedRecovery).toBe(true);
    await page.keyboard.press("Enter");

    await expect(resultList).toBeVisible();
    await expect(firstCard).toContainText("U91543WB1991PTC100411");
  });

  test("near-twin disambiguation displays distinct metadata and captures screenshot", async ({
    page,
  }) => {
    const searchInput = page.getByRole("searchbox", {
      name: /Search by company name, former name, CIN, or LLPIN/i,
    });
    await searchInput.fill("Manthan Logistics Private Limited");
    await page.locator("aside").getByRole("checkbox", { name: /Telangana/i }).check();
    await page.locator("aside").getByRole("checkbox", { name: /^Active/i }).check();

    const items = page.getByRole("list", { name: "Search results" }).getByRole("listitem");
    await expect(items).toHaveCount(2);
    await expect(items.nth(0)).toContainText("U16488TG1997PTC100685");
    await expect(items.nth(1)).toContainText("U98736TG2000PTC157129");
    await expect(items.nth(0)).toContainText(/Similar name/i);
    await expect(items.nth(1)).toContainText(/Similar name/i);
    await assertNoHorizontalOverflow(page);
    await page.evaluate(() => window.scrollTo(0, 0));

    await page.screenshot({
      path: screenshotPath("desktop-near-twins.png"),
      fullPage: true,
    });
  });

  test("empty, symbol-only, 500+ char paste truncation, and no-match / did-you-mean recovery", async ({
    page,
  }) => {
    const searchInput = page.getByRole("searchbox", {
      name: /Search by company name, former name, CIN, or LLPIN/i,
    });

    // Empty / whitespace stays in discovery view
    await searchInput.fill("   ");
    await expect(page.getByRole("button", { name: /Exact CIN/i })).toBeVisible();

    // Symbol-only input warns without crashing
    await searchInput.fill("!!!@@@");
    await expect(page.getByText(/Unsupported symbols were ignored/i)).toBeVisible();

    // 500+ char paste emits truncation warning and keeps layout intact
    const longQuery = "Chandika ".repeat(65);
    await searchInput.fill(longQuery);
    await expect(page.getByText(/exceeded 200 characters and was truncated/i)).toBeVisible();
    await assertNoHorizontalOverflow(page);

    // Near-miss triggers Did you mean clickable suggestion
    await searchInput.fill("Chandikazzz");
    await expect(page.getByText(/Did you mean/i)).toBeVisible();
    await page.getByRole("button", { name: /chandika/i }).first().click();
    await expect(
      page.getByRole("list", { name: "Search results" }).getByRole("listitem").first()
    ).toContainText("Chandika");

    // Unrecoverable query renders No matching companies found without crashing
    await searchInput.fill("qxwvzjkplm");
    await expect(page.getByText("No matching companies found")).toBeVisible();
    await assertNoHorizontalOverflow(page);
  });
});

test.describe("Mobile responsive search and filter drawer flows", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile-pixel-5", "Mobile project only");
    await page.goto("/");
  });

  test("single-column results, filter bottom sheet, removable pills, and zero horizontal overflow at 390px and 375px", async ({
    page,
  }) => {
    const searchInput = page.getByRole("searchbox", {
      name: /Search by company name, former name, CIN, or LLPIN/i,
    });
    await searchInput.fill("Chandika Textiles");

    const items = page.getByRole("list", { name: "Search results" }).getByRole("listitem");
    await expect(items).toHaveCount(5);

    // Assert single-column vertical stacking at 390x844
    await page.setViewportSize({ width: 390, height: 844 });
    await assertNoHorizontalOverflow(page);
    const box0 = await items.nth(0).boundingBox();
    const box1 = await items.nth(1).boundingBox();
    expect(box0).not.toBeNull();
    expect(box1).not.toBeNull();
    expect(box1!.y).toBeGreaterThan(box0!.y + box0!.height - 2);
    expect(Math.abs(box1!.x - box0!.x)).toBeLessThanOrEqual(2);

    // Open mobile Filter bottom sheet
    await page.getByRole("button", { name: /Open filters/i }).click();
    const dialog = page.getByRole("dialog", { name: "Filter companies" });
    await expect(dialog).toBeVisible();

    // Select Status = Active and State = West Bengal
    await dialog.getByRole("checkbox", { name: /^Active/i }).check();
    await dialog.getByRole("checkbox", { name: /West Bengal/i }).check();
    await assertNoHorizontalOverflow(page);

    await page.screenshot({
      path: screenshotPath("mobile-filter-drawer.png"),
      fullPage: false,
    });

    // Apply / close bottom sheet
    await dialog.getByRole("button", { name: /Show \d+ result/i }).click();
    await expect(dialog).not.toBeVisible();

    // Removable filter pills appear and results filter down
    await expect(page.getByRole("button", { name: "Remove filter: Active" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Remove filter: West Bengal" })).toBeVisible();
    await expect(items).toHaveCount(1);
    await expect(items.first()).toContainText("U64234WB1998PTC181515");
    await assertNoHorizontalOverflow(page);

    await page.screenshot({
      path: screenshotPath("mobile-results.png"),
      fullPage: true,
    });

    // Verify 375x667 viewport also has zero horizontal overflow
    await page.setViewportSize({ width: 375, height: 667 });
    await assertNoHorizontalOverflow(page);
    await expect(page.getByRole("button", { name: "Remove filter: Active" })).toBeVisible();
  });
});
