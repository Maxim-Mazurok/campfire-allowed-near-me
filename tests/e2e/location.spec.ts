import { expect, test } from "@playwright/test";

test("shows stale warning in warnings dialog when upstream scrape falls back to cache", async ({
  page
}) => {
  await page.route("**/forests-snapshot.json", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        fetchedAt: "2026-02-21T10:00:00.000Z",
        stale: true,
        sourceName: "Forestry Corporation NSW",
        availableFacilities: [],
        availableClosureTags: [],
        matchDiagnostics: {
          unmatchedFacilitiesForests: [],
          fuzzyMatches: []
        },
        warnings: ["Forestry site anti-bot verification blocked scraping."],
        forests: []
      })
    });
  });

  await page.goto("/");
  await expect(page.getByTestId("warnings-btn")).toContainText("1");
  await page.getByTestId("warnings-btn").click();
  const warningsDialog = page.getByTestId("warnings-dialog");
  await expect(warningsDialog).toContainText(
    "anti-bot verification blocked scraping"
  );
  await expect(warningsDialog).toHaveCSS("background-color", "rgb(255, 255, 255)");
});

test("does not request geolocation on page load when permission is not granted", async ({
  page
}) => {
  await page.context().clearPermissions();

  await page.route("**/forests-snapshot.json", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        fetchedAt: new Date().toISOString(),
        stale: false,
        sourceName: "Forestry Corporation NSW",
        availableFacilities: [],
        availableClosureTags: [],
        matchDiagnostics: {
          unmatchedFacilitiesForests: [],
          fuzzyMatches: []
        },
        warnings: [],
        forests: []
      })
    });
  });

  await page.goto("/");
  await expect(page.getByTestId("location-panel")).toContainText("Showing for Sydney");
  await expect(page.getByTestId("nearest-empty")).toBeVisible();
});

test("uses current location on page load when permission is already granted", async ({
  page
}) => {
  await page.context().grantPermissions(["geolocation"]);
  await page.context().setGeolocation({ latitude: -33.9, longitude: 151.1 });

  await page.route("**/forests-snapshot.json", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        fetchedAt: new Date().toISOString(),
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
  await expect(page.getByTestId("nearest-spot")).toContainText(
    "Closest legal campfire"
  );
});

test("keeps nearest spot when non-location response resolves after location response", async ({
  page
}) => {
  await page.context().grantPermissions(["geolocation"]);
  await page.context().setGeolocation({ latitude: -33.9, longitude: 151.1 });

  await page.route("**/forests-snapshot.json", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        fetchedAt: new Date().toISOString(),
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
            id: "forest-fast",
            source: "Forestry Corporation NSW",
            areas: [{ areaName: "Area Fast", areaUrl: "https://example.com/fast", banStatus: "NOT_BANNED", banStatusText: "No Solid Fuel Fire Ban", banScope: "ALL" }],
            forestName: "Fast Forest",
            forestUrl: "https://www.forestrycorporation.com.au/visit/forests/fast-forest",
            totalFireBanStatus: "NOT_BANNED",
            totalFireBanStatusText: "No Total Fire Ban",
            latitude: -33.9,
            longitude: 151.1,
            geocodeName: "Fast Forest",
            facilities: {}
          }
        ]
      })
    });
  });

  await page.goto("/");
  await expect(page.getByTestId("nearest-spot")).toContainText("Fast Forest");
  await expect(page.getByTestId("nearest-empty")).toHaveCount(0);
});
