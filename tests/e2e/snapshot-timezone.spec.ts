import { expect, test } from "@playwright/test";
import { buildForestCardFixture } from "../unit/forest-card-test-fixtures";

test.use({ timezoneId: "UTC" });

test("a UTC browser returning to the tab expires Sydney data at 13:00 UTC in summer", async ({ page }) => {
  // Keep the native Date constructor for TZDate. Only change the current instant.
  await page.addInitScript(() => {
    Date.now = () => Date.parse("2026-12-20T12:59:00Z");
  });
  await page.route("**/api/routes", route => route.fulfill({ json: { routes: {}, warnings: [] } }));
  await page.route("**/forests-snapshot.json", route => route.fulfill({ json: {
    fetchedAt: "2026-12-20T12:30:00Z",
    stale: false,
    sourceName: "NSW",
    availableFacilities: [],
    matchDiagnostics: { unmatchedFacilitiesForests: [], fuzzyMatches: [] },
    warnings: [],
    forests: [buildForestCardFixture({ closureStatus: "NONE", closureNotices: [] })]
  } }));

  await page.goto("/");
  await expect(page.getByTestId("nearest-spot")).toContainText("Forest A");
  await page.evaluate(() => {
    Date.now = () => Date.parse("2026-12-20T13:00:00Z");
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(page.getByRole("alert")).toContainText("out of date");
  await expect(page.getByTestId("nearest-spot")).toHaveCount(0);
});
