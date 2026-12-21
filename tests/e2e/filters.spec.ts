import { expect, test } from "@playwright/test";

test("loads forests, applies filters, and resolves nearest legal spot", async ({
  page
}) => {
  await page.route("**/forests-snapshot.json", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        fetchedAt: new Date().toISOString(),
        stale: false,
        sourceName: "Forestry Corporation NSW",
        availableFacilities: [
          {
            key: "fishing",
            label: "Fishing",
            paramName: "fishing",
            iconKey: "fishing"
          },
          {
            key: "camping",
            label: "Camping",
            paramName: "camping",
            iconKey: "camping"
          }
        ],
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
            facilities: {
              fishing: true,
              camping: true
            }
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
            longitude: 151.3,
            geocodeName: "Forest B",
            facilities: {
              fishing: false,
              camping: true
            }
          },
          {
            id: "forest-c",
            source: "Forestry Corporation NSW",
            areas: [{ areaName: "Area 2", areaUrl: "https://example.com/c", banStatus: "BANNED", banStatusText: "Solid Fuel Fire Ban", banScope: "ALL" }],
            forestName: "Forest C",
            forestUrl: "https://www.forestrycorporation.com.au/visit/forests/forest-c",
            totalFireBanStatus: "BANNED",
            totalFireBanStatusText: "Total Fire Ban",
            latitude: -35.0,
            longitude: 151.4,
            geocodeName: "Forest C",
            facilities: {
              fishing: true,
              camping: false
            }
          }
        ]
      })
    });
  });

  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Campfire Allowed Near Me" })).toBeVisible();
  await page.getByTestId("advanced-filters-toggle").click();
  await expect(page.getByRole("link", { name: "Solid Fuel Fire Ban" })).toHaveAttribute(
    "href",
    "https://www.forestrycorporation.com.au/visit/solid-fuel-fire-bans"
  );
  await expect(page.getByRole("link", { name: "Facilities" })).toHaveAttribute(
    "href",
    "https://www.forestrycorporation.com.au/visit/forests"
  );
  await expect(page.getByTestId("settings-btn")).toBeVisible();
  await page.getByTestId("settings-btn").click();
  const settingsDialog = page.getByTestId("settings-dialog");
  await expect(settingsDialog).toBeVisible();
  await expect(page.getByTestId("settings-tolls-avoid")).toBeChecked();
  await expect(settingsDialog).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await settingsDialog.getByRole("button", { name: "Close" }).click();
  await expect(page.getByTestId("forest-row").first()).toBeVisible();

  const firstForestRow = page.getByTestId("forest-row").first();
  await expect(firstForestRow.getByRole("link", { name: "Forest A", exact: true })).toHaveAttribute(
    "href",
    "https://www.forestrycorporation.com.au/visit/forests/forest-a"
  );
  await expect(firstForestRow.getByRole("link", { name: "Area 1" })).toHaveAttribute(
    "href",
    "https://example.com/a#:~:text=Forest%20A"
  );
  await expect(firstForestRow.getByTestId("forest-navigation-link")).toHaveAttribute(
    "href",
    "https://www.google.com/maps/dir/?api=1&destination=-33.9%2C151.1&travelmode=driving"
  );

  const totalRows = await page.getByTestId("forest-row").count();
  expect(totalRows).toBeGreaterThan(0);

  await page.getByTestId("forest-search-input").fill("Forest B");
  await expect(page.getByTestId("forest-row")).toHaveCount(1);
  await expect(page.getByTestId("forest-row").first()).toContainText("Forest B");
  await page.getByTestId("forest-search-input").fill("");
  await expect(page.getByTestId("forest-row")).toHaveCount(totalRows);

  const solidFuelBanFilter = page.getByRole("radiogroup", { name: "Solid fuel fire ban filter" });
  const totalFireBanFilter = page.getByRole("radiogroup", { name: "Total fire ban filter" });

  await solidFuelBanFilter.getByText("Banned", { exact: true }).click();
  const bannedRows = await page.getByTestId("forest-row").count();
  expect(bannedRows).toBeLessThanOrEqual(totalRows);
  if (bannedRows > 0) {
    const bannedStatuses = await page
      .locator("[data-testid='forest-row'] .status-pill-row > *:first-child")
      .allTextContents();
    expect(bannedStatuses.every((text) => text.includes("Campfire: banned") || text.includes("Campfire: camps only"))).toBe(true);
  }

  await solidFuelBanFilter.getByText("Not banned").click();
  const allowedRows = await page.getByTestId("forest-row").count();
  expect(allowedRows).toBeLessThanOrEqual(totalRows);
  if (allowedRows > 0) {
    const allowedStatuses = await page
      .locator("[data-testid='forest-row'] .status-pill-row > *:first-child")
      .allTextContents();
    expect(allowedStatuses.every((text) => text.includes("Campfire: allowed"))).toBe(true);
  }

  await solidFuelBanFilter.getByText("All", { exact: true }).click();
  await totalFireBanFilter.getByText("Banned", { exact: true }).click();
  const totalFireBanRows = await page.getByTestId("forest-row").count();
  expect(totalFireBanRows).toBe(1);
  const totalFireBanStatuses = await page
    .locator("[data-testid='forest-row'] .status-pill-row > *:nth-child(2)")
    .allTextContents();
  expect(totalFireBanStatuses.every((text) => text.includes("Fire ban: active"))).toBe(true);
  await totalFireBanFilter.getByText("All", { exact: true }).click();

  await page.getByTestId("facility-filter-fishing-include").click();
  const fishingRows = await page.getByTestId("forest-row").count();
  expect(fishingRows).toBe(2);

  await page.getByTestId("facility-filter-fishing-include").click();
  const resetFromIncludeRows = await page.getByTestId("forest-row").count();
  expect(resetFromIncludeRows).toBe(totalRows);

  await page.getByTestId("facility-filter-fishing-exclude").click();
  const noFishingRows = await page.getByTestId("forest-row").count();
  expect(noFishingRows).toBe(1);

  await page.getByTestId("facility-filter-fishing-exclude").click();
  const resetFromExcludeRows = await page.getByTestId("forest-row").count();
  expect(resetFromExcludeRows).toBe(totalRows);

  await page.getByTestId("locate-btn").click();
  await expect
    .poll(async () => {
      const nearestCount = await page.getByTestId("nearest-spot").count();
      const nearestEmptyCount = await page.getByTestId("nearest-empty").count();
      return nearestCount + nearestEmptyCount;
    })
    .toBeGreaterThan(0);
});

test("persists location and filters across reloads", async ({ page }) => {
  await page.context().grantPermissions(["geolocation"]);
  await page.context().setGeolocation({ latitude: -33.9, longitude: 151.1 });

  await page.route("**/forests-snapshot.json", async (route) => {
    const requestUrl = new URL(route.request().url());
    const hasLocation =
      requestUrl.searchParams.has("lat") && requestUrl.searchParams.has("lng");

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        fetchedAt: new Date().toISOString(),
        stale: false,
        sourceName: "Forestry Corporation NSW",
        availableFacilities: [
          {
            key: "fishing",
            label: "Fishing",
            paramName: "fishing",
            iconKey: "fishing"
          }
        ],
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
            facilities: {
              fishing: false
            }
          },
          {
            id: "forest-b",
            source: "Forestry Corporation NSW",
            areas: [{ areaName: "Area 2", areaUrl: "https://example.com/b", banStatus: "BANNED", banStatusText: "Solid Fuel Fire Ban", banScope: "ALL" }],
            forestName: "Forest B",
            forestUrl: "https://www.forestrycorporation.com.au/visit/forests/forest-b",
            totalFireBanStatus: "NOT_BANNED",
            totalFireBanStatusText: "No Total Fire Ban",
            latitude: -34.5,
            longitude: 149.1,
            geocodeName: "Forest B",
            facilities: {
              fishing: true
            }
          }
        ]
      })
    });
  });

  await page.goto("/");
  await expect(page.getByTestId("nearest-spot")).toContainText("Closest legal campfire");

  const solidFuelBanFilter = page.getByRole("radiogroup", { name: "Solid fuel fire ban filter" });

  await page.getByTestId("advanced-filters-toggle").click();
  await solidFuelBanFilter.getByText("Banned", { exact: true }).click();
  await page.getByTestId("facility-filter-fishing-include").click();
  await expect(page.getByTestId("forest-row")).toHaveCount(1);

  await page.context().clearPermissions();
  await page.reload();

  await page.getByTestId("advanced-filters-toggle").click();
  await expect(solidFuelBanFilter.locator("input[value='BANNED']")
  ).toBeChecked();
  await expect(page.getByTestId("facility-filter-fishing-include")).toHaveClass(/mantine-active/);
  await expect(page.getByTestId("forest-row")).toHaveCount(1);
  await expect(page.getByTestId("nearest-spot")).toContainText("Closest legal campfire");
});
