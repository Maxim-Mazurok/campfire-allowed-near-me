import { expect, test } from "@playwright/test";
import { clearStoredPreferences } from "./app-helpers";

test("shows facilities mismatch and fuzzy-match details in warnings dialog with links", async ({
  page
}) => {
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
          unmatchedFacilitiesForests: ["Coolangubra State Forest", "Bermagui State Forest"],
          fuzzyMatches: [
            {
              fireBanForestName: "Belangalo State Forest",
              facilitiesForestName: "Belanglo State Forest",
              score: 0.96
            },
            {
              fireBanForestName: "Belangalo State Forest",
              facilitiesForestName: "Belangaloo State Forest",
              score: 0.91
            }
          ]
        },
        warnings: [
          "Facilities page includes 1 forest(s) not present on the Solid Fuel Fire Ban pages: Coolangubra State Forest."
        ],
        forests: [
          {
            id: "forest-a",
            source: "Forestry Corporation NSW",
            areas: [{ areaName: "South Coast", areaUrl: "https://www.forestrycorporation.com.au/visit/solid-fuel-fire-bans/state-forests-of-the-south-coast-of-nsw", banStatus: "NOT_BANNED", banStatusText: "No Solid Fuel Fire Ban", banScope: "ALL" }],
            forestName: "Belangalo State Forest",
            totalFireBanStatus: "NOT_BANNED",
            totalFireBanStatusText: "No Total Fire Ban",
            latitude: -35.2,
            longitude: 150.4,
            geocodeName: "Belangalo State Forest",
            facilities: {}
          }
        ]
      })
    });
  });

  await page.goto("/");
  await expect(page.getByTestId("warnings-btn")).toContainText("4");
  await page.getByTestId("warnings-btn").click();

  await expect(page.getByTestId("warnings-dialog")).toContainText(
    "Facilities page includes 2 forest(s) not present on the Solid Fuel Fire Ban pages."
  );
  await expect(page.getByTestId("warnings-dialog")).toContainText(
    "Applied fuzzy facilities matching for 2 forest name(s) with minor naming differences."
  );
  await expect(page.getByTestId("warnings-dialog")).not.toContainText(
    "Facilities page includes 1 forest(s) not present on the Solid Fuel Fire Ban pages: Coolangubra State Forest."
  );
  const warningsDialog = page.getByTestId("warnings-dialog");
  await expect(warningsDialog.getByRole("link", { name: "Facilities page" })).toHaveAttribute(
    "href",
    "https://www.forestrycorporation.com.au/visit/forests"
  );
  await expect(warningsDialog.getByRole("link", { name: "Solid Fuel Fire Ban" })).toHaveAttribute(
    "href",
    "https://www.forestrycorporation.com.au/visit/solid-fuel-fire-bans"
  );
  await expect(warningsDialog.getByRole("link", { name: "Coolangubra State Forest" })).toHaveAttribute(
    "href",
    "https://www.forestrycorporation.com.au/visit/forests/coolangubra-state-forest"
  );
  await expect(warningsDialog.getByRole("link", { name: "Belanglo State Forest" })).toHaveAttribute(
    "href",
    "https://www.forestrycorporation.com.au/visit/forests/belanglo-state-forest"
  );
  const fireBanForestLinks = warningsDialog.getByRole("link", { name: "Belangalo State Forest" });
  await expect(fireBanForestLinks).toHaveCount(2);
  await expect(fireBanForestLinks.first()).toHaveAttribute(
    "href",
    "https://www.forestrycorporation.com.au/visit/solid-fuel-fire-bans/state-forests-of-the-south-coast-of-nsw#:~:text=Belangalo%20State%20Forest"
  );
});

test("opens fire-ban forest table from warnings and sorts by forest and region", async ({
  page
}) => {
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
          unmatchedFacilitiesForests: ["Coolangubra State Forest"],
          fuzzyMatches: []
        },
        warnings: [],
        forests: [
          {
            id: "fire-ban-zulu",
            source: "Forestry Corporation NSW",
            areas: [{ areaName: "Far North", areaUrl: "https://example.com/far-north", banStatus: "NOT_BANNED", banStatusText: "No Solid Fuel Fire Ban", banScope: "ALL" }],
            forestName: "Zulu State Forest",
            totalFireBanStatus: "NOT_BANNED",
            totalFireBanStatusText: "No Total Fire Ban",
            latitude: -29.2,
            longitude: 153.5,
            geocodeName: "Zulu State Forest",
            facilities: {}
          },
          {
            id: "fire-ban-alpha",
            source: "Forestry Corporation NSW",
            areas: [{ areaName: "South Coast", areaUrl: "https://example.com/south-coast", banStatus: "NOT_BANNED", banStatusText: "No Solid Fuel Fire Ban", banScope: "ALL" }],
            forestName: "Alpha State Forest",
            totalFireBanStatus: "NOT_BANNED",
            totalFireBanStatusText: "No Total Fire Ban",
            latitude: -35.5,
            longitude: 150.2,
            geocodeName: "Alpha State Forest",
            facilities: {}
          },
          {
            id: "fire-ban-beta",
            source: "Forestry Corporation NSW",
            areas: [{ areaName: "Central West", areaUrl: "https://example.com/central-west", banStatus: "BANNED", banStatusText: "Solid Fuel Fire Ban", banScope: "ALL" }],
            forestName: "Beta State Forest",
            totalFireBanStatus: "NOT_BANNED",
            totalFireBanStatusText: "No Total Fire Ban",
            latitude: -33.4,
            longitude: 149.6,
            geocodeName: "Beta State Forest",
            facilities: {}
          },
          {
            id: "facilities-only-coolangubra",
            source: "Forestry Corporation NSW",
            areas: [{ areaName: "Unknown (not listed on Solid Fuel Fire Ban pages)", areaUrl: "https://www.forestrycorporation.com.au/visit/solid-fuel-fire-bans", banStatus: "UNKNOWN", banStatusText: "Unknown (not listed on Solid Fuel Fire Ban pages)", banScope: "ALL" }],
            forestName: "Coolangubra State Forest",
            totalFireBanStatus: "NOT_BANNED",
            totalFireBanStatusText: "No Total Fire Ban",
            latitude: -36.4,
            longitude: 149.2,
            geocodeName: "Coolangubra State Forest",
            facilities: {}
          }
        ]
      })
    });
  });

  await page.goto("/");
  await page.getByTestId("warnings-btn").click();
  await page.getByTestId("open-fire-ban-forest-table-btn").click();

  const table = page.getByTestId("fire-ban-forest-table");
  await expect(table).toBeVisible();
  await expect(page.getByTestId("fire-ban-forest-table-row")).toHaveCount(3);
  await expect(table).not.toContainText("Coolangubra State Forest");

  const firstRow = page.getByTestId("fire-ban-forest-table-row").first();
  await expect(firstRow).toContainText("Alpha State Forest");
  await expect(firstRow).toContainText("South Coast");

  await page.getByTestId("fire-ban-forest-table-region-sort").click();
  await expect(firstRow).toContainText("Beta State Forest");
  await expect(firstRow).toContainText("Central West");

  await page.getByTestId("fire-ban-forest-table-region-sort").click();
  await expect(firstRow).toContainText("Alpha State Forest");
  await expect(firstRow).toContainText("South Coast");

  await page.getByTestId("fire-ban-forest-table-forest-sort").click();
  await expect(firstRow).toContainText("Alpha State Forest");
  await expect(firstRow).toContainText("South Coast");

  await page.getByTestId("fire-ban-forest-table-forest-sort").click();
  await expect(firstRow).toContainText("Zulu State Forest");
  await expect(firstRow).toContainText("Far North");
});

test("shows unmapped forests with diagnostics and fallback links in warnings dialog", async ({
  page
}) => {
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
            id: "alpha",
            source: "Forestry Corporation NSW",
            areas: [{ areaName: "North Region", areaUrl: "https://example.com/north-region", banStatus: "NOT_BANNED", banStatusText: "No Solid Fuel Fire Ban", banScope: "ALL" }],
            forestName: "Alpha State Forest",
            forestUrl: "https://www.forestrycorporation.com.au/visit/forests/alpha-state-forest",
            totalFireBanStatus: "NOT_BANNED",
            totalFireBanStatusText: "No Total Fire Ban",
            latitude: null,
            longitude: null,
            geocodeName: null,
            geocodeDiagnostics: {
              reason: "Geocoding lookup limit reached before coordinates were resolved.",
              debug: [
                "Forest lookup: LIMIT_REACHED | query=Alpha State Forest, North Region, New South Wales, Australia"
              ]
            },
            facilities: {}
          },
          {
            id: "bravo",
            source: "Forestry Corporation NSW",
            areas: [{ areaName: "South Region", areaUrl: "https://example.com/south-region", banStatus: "NOT_BANNED", banStatusText: "No Solid Fuel Fire Ban", banScope: "ALL" }],
            forestName: "Bravo State Forest",
            totalFireBanStatus: "NOT_BANNED",
            totalFireBanStatusText: "No Total Fire Ban",
            latitude: null,
            longitude: null,
            geocodeName: null,
            geocodeDiagnostics: {
              reason: "No usable geocoding results were returned for this forest.",
              debug: [
                "Forest lookup: EMPTY_RESULT | query=Bravo State Forest, South Region, New South Wales, Australia | results=0",
                "Area fallback: EMPTY_RESULT | query=South Region, New South Wales, Australia | results=0"
              ]
            },
            facilities: {}
          }
        ]
      })
    });
  });

  await page.goto("/");
  await expect(page.getByTestId("warnings-btn")).toContainText("2");
  await page.getByTestId("warnings-btn").click();

  const unmappedSection = page.getByTestId("warnings-unmapped-section");
  await expect(unmappedSection).toContainText("2 forest(s) could not be mapped to coordinates.");
  await expect(unmappedSection.getByRole("link", { name: "Alpha State Forest" })).toHaveAttribute(
    "href",
    "https://www.forestrycorporation.com.au/visit/forests/alpha-state-forest"
  );
  await expect(unmappedSection.getByRole("link", { name: "Bravo State Forest" })).toHaveAttribute(
    "href",
    "https://example.com/south-region#:~:text=Bravo%20State%20Forest"
  );
  await expect(unmappedSection).toContainText(
    "Geocoding lookup limit reached before coordinates were resolved."
  );

  await unmappedSection.getByText("Debug info").first().click();
  await expect(unmappedSection).toContainText("Forest lookup: LIMIT_REACHED");
});

test("prompts for location access when geolocation is unavailable", async ({
  page
}) => {
  await page.addInitScript(() => {
    const geolocationPrototype = Object.getPrototypeOf(navigator.geolocation);
    Object.defineProperty(geolocationPrototype, "getCurrentPosition", {
      configurable: true,
      value: (_success: unknown, error?: (geoError: { message: string }) => void) => {
        if (typeof error === "function") {
          error({
            message: "Location access blocked for test."
          });
        }
      }
    });
  });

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
        forests: []
      })
    });
  });

  await page.goto("/");
  await expect(page.getByTestId("location-panel")).toContainText("Showing for Sydney");
  await expect(page.getByTestId("nearest-empty")).toBeVisible();

  await page.getByTestId("locate-btn").click();
  await expect(page.locator(".error")).toContainText(
    "Unable to read your location: Location access blocked for test."
  );
});

test("settings dialog is visible above the map and interactable by coordinates", async ({
  page
}) => {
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
            id: "forest-ztest",
            source: "Forestry Corporation NSW",
            areas: [{ areaName: "Area 1", areaUrl: "https://example.com/a", banStatus: "NOT_BANNED", banStatusText: "No Solid Fuel Fire Ban", banScope: "ALL" }],
            forestName: "Forest Z-Test",
            forestUrl: "https://www.forestrycorporation.com.au/visit/forests/forest-ztest",
            totalFireBanStatus: "NOT_BANNED",
            totalFireBanStatusText: "No Total Fire Ban",
            latitude: -32.1633,
            longitude: 147.0166,
            geocodeName: "Forest Z-Test",
            facilities: {}
          }
        ]
      })
    });
  });

  await page.goto("/");
  await expect(page.getByTestId("forest-row")).toHaveCount(1);

  await page.getByTestId("settings-btn").click();
  const settingsDialog = page.getByTestId("settings-dialog");
  await expect(settingsDialog).toBeVisible();

  const avoidTollsRadio = page.getByTestId("settings-tolls-avoid");
  const radioBox = await avoidTollsRadio.boundingBox();
  expect(radioBox).not.toBeNull();

  await page.mouse.click(radioBox!.x + radioBox!.width / 2, radioBox!.y + radioBox!.height / 2);
  await expect(avoidTollsRadio).toBeChecked();

  const allowTollsRadio = page.getByTestId("settings-tolls-allow");
  const allowRadioBox = await allowTollsRadio.boundingBox();
  expect(allowRadioBox).not.toBeNull();

  await page.mouse.click(
    allowRadioBox!.x + allowRadioBox!.width / 2,
    allowRadioBox!.y + allowRadioBox!.height / 2
  );
  await expect(allowTollsRadio).toBeChecked();
  await expect(avoidTollsRadio).not.toBeChecked();

  const closeButton = settingsDialog.getByRole("button", { name: "Close" });
  const closeButtonBox = await closeButton.boundingBox();
  expect(closeButtonBox).not.toBeNull();
  await page.mouse.click(
    closeButtonBox!.x + closeButtonBox!.width / 2,
    closeButtonBox!.y + closeButtonBox!.height / 2
  );
  await expect(settingsDialog).not.toBeVisible();
});

test("warnings dialog is visible above the map and interactable by coordinates", async ({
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
        forests: [
          {
            id: "forest-wtest",
            source: "Forestry Corporation NSW",
            areas: [{ areaName: "Area 1", areaUrl: "https://example.com/a", banStatus: "NOT_BANNED", banStatusText: "No Solid Fuel Fire Ban", banScope: "ALL" }],
            forestName: "Forest W-Test",
            forestUrl: "https://www.forestrycorporation.com.au/visit/forests/forest-wtest",
            totalFireBanStatus: "NOT_BANNED",
            totalFireBanStatusText: "No Total Fire Ban",
            latitude: -32.1633,
            longitude: 147.0166,
            geocodeName: "Forest W-Test",
            facilities: {}
          }
        ]
      })
    });
  });

  await page.goto("/");
  await expect(page.getByTestId("forest-row")).toHaveCount(1);

  const warningsButton = page.getByTestId("warnings-btn");
  await expect(warningsButton).toBeEnabled();
  const warningsButtonBox = await warningsButton.boundingBox();
  expect(warningsButtonBox).not.toBeNull();
  await page.mouse.click(
    warningsButtonBox!.x + warningsButtonBox!.width / 2,
    warningsButtonBox!.y + warningsButtonBox!.height / 2
  );

  const warningsDialog = page.getByTestId("warnings-dialog");
  await expect(warningsDialog).toBeVisible();
  await expect(warningsDialog).toContainText("anti-bot verification blocked scraping");

  const dialogBox = await warningsDialog.boundingBox();
  expect(dialogBox).not.toBeNull();
  expect(dialogBox!.width).toBeGreaterThan(100);
  expect(dialogBox!.height).toBeGreaterThan(50);

  const closeButton = warningsDialog.getByRole("button", { name: "Close" });
  const closeButtonBox = await closeButton.boundingBox();
  expect(closeButtonBox).not.toBeNull();
  await page.mouse.click(
    closeButtonBox!.x + closeButtonBox!.width / 2,
    closeButtonBox!.y + closeButtonBox!.height / 2
  );
  await expect(warningsDialog).not.toBeVisible();
});
