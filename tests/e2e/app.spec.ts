import { expect, test } from "@playwright/test";
import { clickForestMarker, panMap, readMapCenter, readPopupLifecycle, clearStoredPreferences } from "./app-helpers";

test("highlights matching map pin when hovering a forest row", async ({ page }) => {
  await page.route("**/forests-snapshot.json", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        fetchedAt: "2026-02-21T10:00:00.000Z",
        stale: false,
        sourceName: "Forestry Corporation NSW",
        availableFacilities: [],
        availableClosureTags: [],
        matchDiagnostics: {
          unmatchedFacilitiesForests: [],
          fuzzyMatches: []
        },
        warnings: [],
        forests: [
          {
            id: "forest-a",
            source: "Forestry Corporation NSW",
            areas: [{ areaName: "Area 1", areaUrl: "https://example.com/a", banStatus: "NOT_BANNED", banStatusText: "No Solid Fuel Fire Ban", banScope: "ALL" }],
            forestName: "Forest A",
            forestUrl: "https://www.forestrycorporation.com.au/visit/forests/forest-a",
            totalFireBanStatus: "NOT_BANNED",
            totalFireBanStatusText: "No Total Fire Ban",
            latitude: -33.9,
            longitude: 151.1,
            geocodeName: "Forest A",
            facilities: {}
          }
        ]
      })
    });
  });

  await page.goto("/");

  const forestRow = page.getByTestId("forest-row").first();
  await expect(forestRow).toBeVisible();
  const mapPanel = page.getByTestId("map-panel");

  await forestRow.hover();

  await expect(forestRow).toHaveCSS("background-color", "rgb(248, 249, 250)");
  await expect(mapPanel).toHaveAttribute("data-hovered-forest-id", "forest-a");

  await page.getByTestId("forest-search-input").hover();
  await expect(mapPanel).toHaveAttribute("data-hovered-forest-id", "");
});

test("opens popup when clicking green matched marker", async ({ page }) => {
  await clearStoredPreferences({ page });
  await page.route("**/forests-snapshot.json", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        fetchedAt: "2026-02-21T10:00:00.000Z",
        stale: false,
        sourceName: "Forestry Corporation NSW",
        availableFacilities: [],
        availableClosureTags: [],
        matchDiagnostics: {
          unmatchedFacilitiesForests: [],
          fuzzyMatches: []
        },
        warnings: [],
        forests: [
          {
            id: "forest-green",
            source: "Forestry Corporation NSW",
            areas: [{ areaName: "Area 1", areaUrl: "https://example.com/a", banStatus: "NOT_BANNED", banStatusText: "No Solid Fuel Fire Ban", banScope: "ALL" }],
            forestName: "Forest Green",
            forestUrl: "https://www.forestrycorporation.com.au/visit/forests/forest-green",
            totalFireBanStatus: "NOT_BANNED",
            totalFireBanStatusText: "No Total Fire Ban",
            latitude: -33.9,
            longitude: 151.1,
            geocodeName: "Forest Green",
            facilities: {}
          }
        ]
      })
    });
  });

  await page.goto("/");
  await expect(page.getByTestId("forest-row")).toHaveCount(1);

  await clickForestMarker({ page, forestId: "forest-green" });

  const forestPopupCard = page.getByTestId("forest-popup-card");
  await expect(forestPopupCard).toBeVisible();
  await expect(forestPopupCard).toContainText("Forest Green");
});

test("opens popup when clicking grey unmatched marker", async ({ page }) => {
  await clearStoredPreferences({ page });
  await page.route("**/forests-snapshot.json", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        fetchedAt: "2026-02-21T10:00:00.000Z",
        stale: false,
        sourceName: "Forestry Corporation NSW",
        availableFacilities: [],
        availableClosureTags: [],
        matchDiagnostics: {
          unmatchedFacilitiesForests: [],
          fuzzyMatches: []
        },
        warnings: [],
        forests: [
          {
            id: "forest-grey",
            source: "Forestry Corporation NSW",
            areas: [{ areaName: "Area 1", areaUrl: "https://example.com/a", banStatus: "BANNED", banStatusText: "Solid Fuel Fire Ban", banScope: "ALL" }],
            forestName: "Forest Grey",
            forestUrl: "https://www.forestrycorporation.com.au/visit/forests/forest-grey",
            totalFireBanStatus: "NOT_BANNED",
            totalFireBanStatusText: "No Total Fire Ban",
            latitude: -33.9,
            longitude: 151.1,
            geocodeName: "Forest Grey",
            facilities: {}
          }
        ]
      })
    });
  });

  await page.goto("/");
  await page.getByTestId("advanced-filters-toggle").click();
  await page.getByRole("radiogroup", { name: "Solid fuel fire ban filter" }).getByText("Not banned").click();
  await expect(page.getByTestId("forest-row")).toHaveCount(0);

  await clickForestMarker({ page, forestId: "forest-grey" });

  const forestPopupCard = page.getByTestId("forest-popup-card");
  await expect(forestPopupCard).toBeVisible();
  await expect(forestPopupCard).toContainText("Forest Grey");
});

test("keeps map position after panning with popup open", async ({ page }) => {
  await clearStoredPreferences({ page });
  await page.route("**/forests-snapshot.json", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        fetchedAt: "2026-02-21T10:00:00.000Z",
        stale: false,
        sourceName: "Forestry Corporation NSW",
        availableFacilities: [],
        availableClosureTags: [],
        matchDiagnostics: {
          unmatchedFacilitiesForests: [],
          fuzzyMatches: []
        },
        warnings: [],
        forests: [
          {
            id: "forest-pan",
            source: "Forestry Corporation NSW",
            areas: [{ areaName: "Area 1", areaUrl: "https://example.com/a", banStatus: "NOT_BANNED", banStatusText: "No Solid Fuel Fire Ban", banScope: "ALL" }],
            forestName: "Forest Pan",
            forestUrl: "https://www.forestrycorporation.com.au/visit/forests/forest-pan",
            totalFireBanStatus: "NOT_BANNED",
            totalFireBanStatusText: "No Total Fire Ban",
            latitude: -33.9,
            longitude: 151.1,
            geocodeName: "Forest Pan",
            facilities: {}
          }
        ]
      })
    });
  });

  await page.goto("/");
  await clickForestMarker({ page, forestId: "forest-pan" });
  await expect(page.getByTestId("forest-popup-card")).toBeVisible();

  const initialMapCenter = await readMapCenter({ page });
  const popupLifecycleBeforePan = await readPopupLifecycle({ page });

  await panMap({ page, offsetX: 200, offsetY: 120 });

  await expect
    .poll(async () => {
      const movedMapCenter = await readMapCenter({ page });
      return Math.hypot(
        movedMapCenter.latitude - initialMapCenter.latitude,
        movedMapCenter.longitude - initialMapCenter.longitude
      );
    })
    .toBeGreaterThan(0.02);

  // Wait for Leaflet inertial scrolling to finish before measuring the pan result
  await page.waitForTimeout(1000);
  const settledMapCenter = await readMapCenter({ page });
  const settledDistanceFromInitial = Math.hypot(
    settledMapCenter.latitude - initialMapCenter.latitude,
    settledMapCenter.longitude - initialMapCenter.longitude
  );

  // Wait again and verify no snap-back occurs
  await page.waitForTimeout(700);
  const finalMapCenter = await readMapCenter({ page });
  const snapBackDistance = Math.hypot(
    finalMapCenter.latitude - settledMapCenter.latitude,
    finalMapCenter.longitude - settledMapCenter.longitude
  );
  const popupLifecycleAfterPan = await readPopupLifecycle({ page });

  expect(settledDistanceFromInitial).toBeGreaterThan(0.02);
  expect(snapBackDistance).toBeLessThan(0.02);
  expect(popupLifecycleAfterPan.mountCount).toBe(popupLifecycleBeforePan.mountCount);
  expect(popupLifecycleAfterPan.unmountCount).toBe(popupLifecycleBeforePan.unmountCount);
});

test("keeps popup stable while hovering forest list", async ({ page }) => {
  await clearStoredPreferences({ page });
  await page.route("**/forests-snapshot.json", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        fetchedAt: "2026-02-21T10:00:00.000Z",
        stale: false,
        sourceName: "Forestry Corporation NSW",
        availableFacilities: [],
        availableClosureTags: [],
        matchDiagnostics: {
          unmatchedFacilitiesForests: [],
          fuzzyMatches: []
        },
        warnings: [],
        forests: [
          {
            id: "forest-a",
            source: "Forestry Corporation NSW",
            areas: [{ areaName: "Area 1", areaUrl: "https://example.com/a", banStatus: "NOT_BANNED", banStatusText: "No Solid Fuel Fire Ban", banScope: "ALL" }],
            forestName: "Forest A",
            forestUrl: "https://www.forestrycorporation.com.au/visit/forests/forest-a",
            totalFireBanStatus: "NOT_BANNED",
            totalFireBanStatusText: "No Total Fire Ban",
            latitude: -33.9,
            longitude: 151.1,
            geocodeName: "Forest A",
            facilities: {}
          },
          {
            id: "forest-b",
            source: "Forestry Corporation NSW",
            areas: [{ areaName: "Area 1", areaUrl: "https://example.com/b", banStatus: "NOT_BANNED", banStatusText: "No Solid Fuel Fire Ban", banScope: "ALL" }],
            forestName: "Forest B",
            forestUrl: "https://www.forestrycorporation.com.au/visit/forests/forest-b",
            totalFireBanStatus: "NOT_BANNED",
            totalFireBanStatusText: "No Total Fire Ban",
            latitude: -34.0,
            longitude: 151.2,
            geocodeName: "Forest B",
            facilities: {}
          }
        ]
      })
    });
  });

  await page.goto("/");
  await clickForestMarker({ page, forestId: "forest-a" });
  await expect(page.getByTestId("forest-popup-card")).toBeVisible();

  const popupLifecycleBeforeHover = await readPopupLifecycle({ page });
  const mapCenterBeforeHover = await readMapCenter({ page });

  const forestRows = page.getByTestId("forest-row");
  await expect(forestRows).toHaveCount(2);
  await forestRows.nth(1).hover();
  await forestRows.nth(0).hover();
  await page.getByTestId("forest-search-input").hover();

  await expect(page.getByTestId("forest-popup-card")).toBeVisible();
  await expect(page.getByTestId("forest-popup-card")).toContainText("Forest A");

  const popupLifecycleAfterHover = await readPopupLifecycle({ page });
  const mapCenterAfterHover = await readMapCenter({ page });
  const mapCenterShift = Math.hypot(
    mapCenterAfterHover.latitude - mapCenterBeforeHover.latitude,
    mapCenterAfterHover.longitude - mapCenterBeforeHover.longitude
  );

  expect(popupLifecycleAfterHover.mountCount).toBe(popupLifecycleBeforeHover.mountCount);
  expect(popupLifecycleAfterHover.unmountCount).toBe(popupLifecycleBeforeHover.unmountCount);
  // Threshold accommodates minor center drift from footer height changes (flex-wrap reflow).
  expect(mapCenterShift).toBeLessThan(0.05);
});
