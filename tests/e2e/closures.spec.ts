import { expect, test } from "@playwright/test";

test("shows closure badges and applies closure filters", async ({ page }) => {
  await page.route("**/forests-snapshot.json", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        fetchedAt: "2026-02-21T10:00:00.000Z",
        stale: false,
        sourceName: "Forestry Corporation NSW",
        availableFacilities: [
          {
            key: "camping",
            label: "Camping",
            paramName: "camping",
            iconKey: "camping"
          },
          {
            key: "twowheeling",
            label: "2WD access",
            paramName: "twowheeling",
            iconKey: "two-wheel-drive"
          },
          {
            key: "fourwheeling",
            label: "4WD tracks",
            paramName: "fourwheeling",
            iconKey: "four-wheel-drive"
          }
        ],
        availableClosureTags: [
          { key: "ROAD_ACCESS", label: "Road/trail access" },
          { key: "CAMPING", label: "Camping impact" },
          { key: "EVENT", label: "Event closure" },
          { key: "OPERATIONS", label: "Operations/safety" }
        ],
        matchDiagnostics: {
          unmatchedFacilitiesForests: [],
          fuzzyMatches: []
        },
        closureDiagnostics: {
          unmatchedNotices: [],
          fuzzyMatches: []
        },
        warnings: [],
        forests: [
          {
            id: "forest-open",
            source: "Forestry Corporation NSW",
            areas: [{ areaName: "Area 1", areaUrl: "https://example.com/open", banStatus: "NOT_BANNED", banStatusText: "No Solid Fuel Fire Ban", banScope: "ALL" }],
            forestName: "Open Forest",
            forestUrl: "https://example.com/open",
            latitude: -33.9,
            longitude: 151.1,
            geocodeName: "Open Forest",
            facilities: {
              camping: true,
              twowheeling: true,
              fourwheeling: true
            },
            closureStatus: "NONE",
            closureNotices: [],
            closureTags: {
              ROAD_ACCESS: false,
              CAMPING: false,
              EVENT: false,
              OPERATIONS: false
            },
            closureImpactSummary: {
              campingImpact: "NONE",
              access2wdImpact: "NONE",
              access4wdImpact: "NONE"
            }
          },
          {
            id: "forest-closed",
            source: "Forestry Corporation NSW",
            areas: [{ areaName: "Area 1", areaUrl: "https://example.com/closed", banStatus: "NOT_BANNED", banStatusText: "No Solid Fuel Fire Ban", banScope: "ALL" }],
            forestName: "Closed Forest",
            forestUrl: "https://example.com/closed",
            latitude: -34.1,
            longitude: 151.3,
            geocodeName: "Closed Forest",
            facilities: {
              camping: true,
              twowheeling: true,
              fourwheeling: true
            },
            closureStatus: "CLOSED",
            closureNotices: [
              {
                id: "100",
                title: "Closed Forest: Closed for event",
                detailUrl: "https://forestclosure.fcnsw.net/ClosureDetailsFrame?id=100",
                listedAt: null,
                listedAtText: null,
                untilAt: null,
                untilText: "further notice",
                forestNameHint: "Closed Forest",
                status: "CLOSED",
                tags: ["ROAD_ACCESS", "EVENT"],
                structuredImpact: {
                  source: "LLM",
                  confidence: "HIGH",
                  campingImpact: "CLOSED",
                  access2wdImpact: "CLOSED",
                  access4wdImpact: "CLOSED",
                  rationale: "Forest closed."
                }
              }
            ],
            closureTags: {
              ROAD_ACCESS: true,
              CAMPING: false,
              EVENT: true,
              OPERATIONS: false
            },
            closureImpactSummary: {
              campingImpact: "CLOSED",
              access2wdImpact: "NONE",
              access4wdImpact: "NONE"
            }
          },
          {
            id: "forest-partial",
            source: "Forestry Corporation NSW",
            areas: [{ areaName: "Area 2", areaUrl: "https://example.com/partial", banStatus: "NOT_BANNED", banStatusText: "No Solid Fuel Fire Ban", banScope: "ALL" }],
            forestName: "Partial Forest",
            forestUrl: "https://example.com/partial",
            latitude: -34.3,
            longitude: 151.4,
            geocodeName: "Partial Forest",
            facilities: {
              camping: true,
              twowheeling: true,
              fourwheeling: true
            },
            closureStatus: "PARTIAL",
            closureNotices: [
              {
                id: "101",
                title: "Partial Forest: Partial road closure",
                detailUrl: "https://forestclosure.fcnsw.net/ClosureDetailsFrame?id=101",
                listedAt: null,
                listedAtText: null,
                untilAt: null,
                untilText: "further notice",
                forestNameHint: "Partial Forest",
                status: "PARTIAL",
                tags: ["ROAD_ACCESS"],
                structuredImpact: {
                  source: "LLM",
                  confidence: "MEDIUM",
                  campingImpact: "RESTRICTED",
                  access2wdImpact: "RESTRICTED",
                  access4wdImpact: "NONE",
                  rationale: "Road and camping area restrictions."
                }
              }
            ],
            closureTags: {
              ROAD_ACCESS: true,
              CAMPING: false,
              EVENT: false,
              OPERATIONS: false
            },
            closureImpactSummary: {
              campingImpact: "RESTRICTED",
              access2wdImpact: "NONE",
              access4wdImpact: "NONE"
            }
          }
        ]
      })
    });
  });

  await page.goto("/");

  await expect(page.getByTestId("forest-row")).toHaveCount(3);
  await expect(
    page.locator("[data-testid='forest-row'] .forest-header-rows").getByText("Closed", { exact: true })
  ).toHaveCount(1);
  await expect(
    page.locator("[data-testid='forest-row'] .forest-header-rows").getByText("Partly closed", { exact: true })
  ).toHaveCount(1);

  const closureStatusFilter = page.getByRole("radiogroup", { name: "Closure status filter" });

  await page.getByTestId("advanced-filters-toggle").click();
  await expect(page.getByRole("link", { name: "Closures & Notices" })).toHaveAttribute(
    "href",
    "https://forestclosure.fcnsw.net"
  );
  await closureStatusFilter.getByText("Open").click();
  await expect(page.getByTestId("forest-row")).toHaveCount(1);

  await closureStatusFilter.getByText("Partly closed").click();
  await expect(page.getByTestId("forest-row")).toHaveCount(1);

  await closureStatusFilter.getByText("Closed", { exact: true }).click();
  await expect(page.getByTestId("forest-row")).toHaveCount(1);

  await closureStatusFilter.getByText("All").click();
  await expect(page.getByTestId("forest-row")).toHaveCount(3);

  await page.getByTestId("has-notices-filter-include").click();
  await expect(page.getByTestId("forest-row")).toHaveCount(2);

  await page.getByTestId("has-notices-filter-any").click();
  await expect(page.getByTestId("forest-row")).toHaveCount(3);

  await page.getByTestId("closure-tag-filter-ROAD_ACCESS-include").click();
  await expect(page.getByTestId("forest-row")).toHaveCount(2);

  const partialRow = page
    .locator("[data-testid='forest-row']")
    .filter({ hasText: "Partial Forest" });
  await expect(partialRow.locator("[data-facility-key='camping'][data-warning='true']")).toHaveCount(1);
  await expect(partialRow.locator("[data-facility-key='twowheeling'][data-warning='false']")).toHaveCount(1);
  await expect(partialRow.locator("[data-facility-key='fourwheeling'][data-warning='false']")).toHaveCount(1);

  await page.getByTestId("closure-tag-filter-ROAD_ACCESS-any").click();
  await expect(page.getByTestId("forest-row")).toHaveCount(3);

  // Camping open filter is only visible when closure status is "Partly closed"
  await closureStatusFilter.getByText("Partly closed").click();

  await page.getByTestId("impact-filter-camping-include").click();
  await expect(page.getByTestId("forest-row")).toHaveCount(1);

  await page.getByTestId("impact-filter-camping-exclude").click();
  await expect(page.getByTestId("forest-row")).toHaveCount(0);

  await page.getByTestId("impact-filter-camping-any").click();
  await expect(page.getByTestId("forest-row")).toHaveCount(1);
});
