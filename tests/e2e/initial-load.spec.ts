import { expect, test } from "@playwright/test";
import { buildForestCardFixture } from "../unit/forest-card-test-fixtures";
import { clickForestMarker } from "./app-helpers";

test("preloads the snapshot once and only downloads optional panels when opened", async ({ page }) => {
  const panels: string[] = [];
  let snapshotRequests = 0;
  await page.route("**/forests-snapshot.json", route => {
    snapshotRequests++;
    return route.fulfill({ json: {
      fetchedAt: new Date().toISOString(),
      stale: false,
      sourceName: "NSW",
      availableFacilities: [],
      matchDiagnostics: { unmatchedFacilitiesForests: [], fuzzyMatches: [] },
      warnings: ["Test warning"],
      forests: [buildForestCardFixture({ closureStatus: "NONE", closureNotices: [] })]
    } });
  });
  await page.route("**/api/routes", route => route.fulfill({ json: { routes: {}, warnings: [] } }));
  await page.route(/\/(FilterPanel|SettingsDialog|WarningsDialog)\.tsx/, route => {
    const path = new URL(route.request().url()).pathname;
    panels.push(path.split("/").pop()!);
    return path.endsWith("WarningsDialog.tsx") ? route.abort() : route.continue();
  });

  await page.goto("/");
  await expect(page.getByTestId("forest-row")).toBeVisible();
  await expect(page.locator('link[rel="preload"][as="fetch"]')).toHaveAttribute("href", "/forests-snapshot.json");
  expect(snapshotRequests).toBe(1);
  expect(panels).toEqual([]);

  await page.getByTestId("advanced-filters-toggle").click();
  await expect(page.locator(".filter-panel")).toBeVisible();
  expect(panels).toEqual(["FilterPanel.tsx"]);

  await page.getByTestId("warnings-btn").click();
  await expect(page.getByRole("alert")).toContainText("Could not load warnings");
  await page.getByRole("button", { name: "Dismiss" }).click();
  await clickForestMarker({ page, forestId: "forest-a" });
  await expect(page.getByTestId("forest-row")).toBeVisible();

  await page.getByTestId("settings-btn").click();
  await expect(page.getByTestId("settings-dialog")).toBeVisible();
  expect(panels).toEqual(["FilterPanel.tsx", "WarningsDialog.tsx", "SettingsDialog.tsx"]);
});

test("large lists render a small window and remain usable after a long scroll", async ({ page }) => {
  const forests = Array.from({ length: 160 }, (_, index) => buildForestCardFixture({
    id: `forest-${index}`,
    forestName: `Forest ${index}`,
    latitude: -33.9 - index / 100,
    closureStatus: "NONE",
    closureNotices: []
  }));
  await page.route("**/api/routes", route => route.fulfill({ json: { routes: {}, warnings: [] } }));
  await page.route("**/forests-snapshot.json", route => route.fulfill({ json: {
    fetchedAt: new Date().toISOString(),
    stale: false,
    sourceName: "NSW",
    availableFacilities: [],
    matchDiagnostics: { unmatchedFacilitiesForests: [], fuzzyMatches: [] },
    warnings: [],
    forests
  } }));

  await page.goto("/");
  const rows = page.getByTestId("forest-row");
  await expect(rows.first()).toBeInViewport();
  expect(await rows.count()).toBeLessThan(20);
  const scroll = page.getByTestId("forest-list-scroll");
  await scroll.evaluate(element => { element.scrollTop = element.scrollHeight; });
  await expect(rows.last()).toHaveAttribute("data-index", "159");
  await expect(rows.last()).toBeInViewport();
  await scroll.evaluate(element => { element.scrollTop = 0; });
  await expect(rows.first()).toHaveAttribute("data-index", "0");
  await expect(rows.first()).toBeInViewport();
});
