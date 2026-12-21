import { districtNames } from "../../shared/victoria";
import { expect, test } from "@playwright/test";
import { clickForestMarker } from "./app-helpers";
import { buildForestCardFixture } from "../unit/forest-card-test-fixtures";

const forest = buildForestCardFixture({
  closureStatus: "NONE", closureNotices: [], facilities: { camping: true }
});
const snapshot = {
  fetchedAt: "2026-12-20T12:59:00Z",
  stale: false, sourceName: "NSW", availableFacilities: [], availableClosureTags: [],
  matchDiagnostics: { unmatchedFacilitiesForests: [], fuzzyMatches: [] },
  warnings: [], forests: [forest]
};

// Playwright replaces Date before TZDate loads. Under that mock, subclasses
// use the browser timezone, so match the Sydney calendar regardless of the CI host.
// Native Date timezone conversion and DST boundaries are covered in unit tests.
test.use({ timezoneId: "Australia/Sydney" });

test.beforeEach(async ({ page }) => {
  await page.route("**/api/victoria", route => route.fulfill({ json: {
    fetchedAt: snapshot.fetchedAt,
    publishedAt: Date.parse(snapshot.fetchedAt) - 870_000,
    districts: Object.fromEntries(districtNames.map(name => [name, "NOT_BANNED"]))
  } }));
  await page.clock.install({ time: new Date(snapshot.fetchedAt) });
  await page.route("**/api/routes", route => route.fulfill({ json: { routes: {}, warnings: [] } }));
});

test("Sydney midnight suspends recommendations while preserving markers until refresh", async ({ page }) => {
  let fetchedAt = snapshot.fetchedAt;
  await page.route("**/forests-snapshot.json", route => route.fulfill({ json: { ...snapshot, fetchedAt } }));
  await page.goto("/");
  await expect(page.getByTestId("nearest-spot")).toContainText("Forest A");
  await page.clock.fastForward(61_000);
  await expect(page.getByRole("alert")).toContainText("out of date");
  await expect(page.getByTestId("nearest-spot")).toHaveCount(0);
  await expect(page.getByTestId("preset-legal-campfire")).toBeDisabled();
  await clickForestMarker({ page, forestId: forest.id });
  await expect(page.getByTestId("forest-row")).toBeVisible();
  fetchedAt = "2026-12-20T13:00:00Z";
  await page.clock.fastForward(15 * 60_000);
  await expect(page.getByTestId("nearest-spot")).toContainText("Forest A");
  await expect(page.getByTestId("preset-legal-campfire")).toBeEnabled();
});

test("only loaded states can be selected and the last state remains visible", async ({ page }) => {
  await page.clock.setFixedTime(new Date(snapshot.fetchedAt));
  await page.route("**/forests-snapshot.json", route => route.fulfill({ json: snapshot }));
  await page.goto("/");
  await page.getByTestId("advanced-filters-toggle").click();
  await expect(page.getByText("VIC", { exact: true })).toHaveCount(0);
  await page.getByText("NSW", { exact: true }).first().click();
  await expect(page.getByTestId("forest-row")).toBeVisible();
});

test("partial camping closure is disclosed and suppresses the camping recommendation", async ({ page }) => {
  await page.clock.setFixedTime(new Date(snapshot.fetchedAt));
  const partial = { ...forest, closureStatus: "PARTIAL",
    closureImpactSummary: { campingImpact: "CLOSED", access2wdImpact: "NONE", access4wdImpact: "NONE" } };
  await page.route("**/forests-snapshot.json", route =>
    route.fulfill({ json: { ...snapshot, forests: [partial] } }));
  await page.goto("/");
  const spot = page.getByTestId("nearest-spot");
  await expect(spot).toContainText("Camping impact: closed");
  await expect(spot).not.toContainText("also has camping");
});

const victoria = {
  ...forest, state: "VIC", id: "vic", forestName: "Victorian Forest", latitude: -37.8, longitude: 145,
  facilities: { camping: true, campfireAllowed: true },
  totalFireBanDiagnostics: { lookupCode: "MATCHED", fireWeatherAreaName: "Central", reason: "Vicmap", debug: [] },
  victoria: {
    stateForest: true, openConfirmed: true, fetchedAt: snapshot.fetchedAt,
    validUntil: "2026-12-20T12:59:30Z", siteVersion: "2026-12-20T00:00:00Z", closureEvidence: "OPEN",
    sourceUrl: "https://www.cfa.vic.gov.au/rss-feeds"
  }
};

test("Victoria expires independently while NSW and Victorian markers remain available", async ({ page }) => {
  await page.context().setGeolocation({ latitude: -37.81, longitude: 144.96 });
  await page.route("**/forests-snapshot.json", route =>
    route.fulfill({ json: { ...snapshot, forests: [forest, victoria] } }));
  await page.goto("/");
  await expect(page.getByTestId("nearest-spot")).toContainText("Victorian Forest");
  await clickForestMarker({ page, forestId: victoria.id });
  await expect(page.getByTestId("forest-popup-card")).toContainText("Fire ban: none");
  await page.clock.fastForward(31_000);
  await expect(page.getByTestId("nearest-spot")).toContainText("Forest A");
  await expect(page.getByTestId("forest-popup-card")).toContainText("Fire ban: unknown");
});

test("a selected state's eligible forest receives its route even with list filters", async ({ page }) => {
  await page.clock.setFixedTime(new Date(snapshot.fetchedAt));
  await page.route("**/forests-snapshot.json", route =>
    route.fulfill({ json: { ...snapshot, forests: [forest, victoria] } }));
  await page.route("**/api/routes", route => {
    const { destinations } = route.request().postDataJSON();
    const routes = Object.fromEntries(destinations.map(({ id }: { id: string }) =>
      [id, { distanceKm: 800, durationMinutes: 500 }]));
    return route.fulfill({ json: { routes, warnings: [], quotaExhausted: false } });
  });
  await page.goto("/");
  await page.getByTestId("advanced-filters-toggle").click();
  await page.getByText("Banned", { exact: true }).first().click();
  await expect(page.getByTestId("forest-row")).toHaveCount(0);
  await page.getByText("NSW", { exact: true }).first().click();
  const spot = page.getByTestId("nearest-spot");
  await expect(spot).toContainText("Victorian Forest");
  await expect(spot).toContainText("800.0 km");
  await expect(spot).toContainText("driving");
});

test("an unknown Total Fire Ban keeps the marker but cannot produce a recommendation", async ({ page }) => {
  await page.clock.setFixedTime(new Date(snapshot.fetchedAt));
  const unknown = { ...forest, totalFireBanStatus: "UNKNOWN", totalFireBanStatusText: "Unknown" };
  await page.route("**/forests-snapshot.json", route =>
    route.fulfill({ json: { ...snapshot, forests: [unknown] } }));
  await page.goto("/");
  await expect(page.getByTestId("nearest-empty")).toBeVisible();
  await clickForestMarker({ page, forestId: forest.id });
});

test("a blank Victorian closure ranks alongside NSW until a refreshed ban removes it", async ({ page }) => {
  await page.clock.fastForward(61_000);
  await page.context().setGeolocation({ latitude: -37.81, longitude: 144.96 });
  let calls = 0;
  let snapshots = 0;
  await page.route("**/api/victoria", async route => {
    const time = await page.evaluate(() => Date.now());
    const status = ++calls === 1 ? "NOT_BANNED" : "BANNED";
    await route.fulfill({ json: {
      publishedAt: time - 1000, fetchedAt: new Date(time).toISOString(),
      districts: Object.fromEntries(districtNames.map(name => [name, status]))
    } });
  });
  const blank = { ...victoria, victoria: {
    ...victoria.victoria, openConfirmed: false, closureEvidence: "UNRECORDED"
  }};
  await page.route("**/forests-snapshot.json", route => {
    snapshots++;
    return route.fulfill({ json: { ...snapshot, forests: [forest, blank], fetchedAt: "2026-12-20T13:00:00Z" } });
  });
  await page.goto("/");
  await expect(page.getByTestId("nearest-spot")).toContainText("Victorian Forest");
  await expect(page.getByTestId("nearest-spot")).toContainText("also has camping");
  await expect(page.getByTestId("forest-row").first()).toContainText("Campfire: allowed");
  await expect(page.getByText("No closure recorded", { exact: false }).last()).toBeVisible();
  await page.clock.fastForward(121_000);
  await expect.poll(() => calls).toBeGreaterThan(1);
  await expect(page.getByTestId("nearest-spot")).toContainText("Forest A");
  await expect(page.getByTestId("forest-row").first()).toContainText("Fire ban: active");
  expect(snapshots).toBe(1);
  await page.getByRole("button", { name: /CFA & DataVic credits/ }).click();
  await expect(page.getByRole("dialog")).toContainText("Country Fire Authority");
  await expect(page.getByRole("link", { name: "CC BY 4.0" })).toHaveAttribute("href", "https://creativecommons.org/licenses/by/4.0/");
});

test("Queensland independently withdraws a recommendation when QPWS issues a park alert", async ({ page }) => {
  let calls = 0;
  let snapshots = 0;
  const site = { park: "Amamoor State Forest", url: "https://parks.qld.gov.au/parks/amamoor/camping/cedar-grove",
    rule: "RING", reviewed: "2025-01-01T00:00:00Z" };
  const qld = { ...forest, state: "QLD", id: "qld-test", forestName: "Cedar Grove",
    queensland: { site, council: "Gympie", collectedAt: snapshot.fetchedAt } };
  await page.route("**/api/queensland", async route => {
    const checkedAt = await page.evaluate(() => Date.now());
    const parks = ++calls === 1 ? ["Another park"] : [site.park];
    const alerts = [{ id: "123", title: "Fire prohibition", parks, dates: "Until tomorrow" }];
    await route.fulfill({ json: { checkedAt, complete: false, oneAlertMissing: true, councils: { GYMPIE: "NOT_BANNED" }, alerts } });
  });
  await page.route("**/forests-snapshot.json", route => {
    snapshots++;
    return route.fulfill({ json: { ...snapshot, forests: [qld] } });
  });
  await page.goto("/");
  await expect(page.getByTestId("nearest-spot")).toContainText("Cedar Grove");
  await expect(page.getByTestId("nearest-spot")).toContainText("Provided fireplaces");
  await expect(page.getByTestId("nearest-spot")).toContainText("One QPWS alert is missing");
  await expect(page.getByTestId("forest-row").getByText("Check park alerts")).toHaveAttribute("href", "https://parks.qld.gov.au/park-alerts");
  await page.clock.fastForward(121_000);
  await expect(page.getByRole("link", { name: "Fire prohibition · Until tomorrow", exact: true })).toBeVisible();
  await expect(page.getByTestId("nearest-spot")).toHaveCount(0);
  await expect(page.getByTestId("forest-row")).toContainText("QPWS fire alert");
  await expect(page.getByTestId("forest-row")).toContainText("QFD · no ban reported");
  expect(snapshots).toBe(1);
});
