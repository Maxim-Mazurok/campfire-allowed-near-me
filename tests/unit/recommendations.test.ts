import { describe, expect, it } from "vitest";
import { buildForestCardFixture } from "./forest-card-test-fixtures";
import { findNearestLegalCampfireWithCamping, findNearestLegalSpot } from "../../web/src/lib/static-snapshot";
import { snapshotExpiresAt, snapshotTime } from "../../shared/snapshot-time";
import { mergeStateResults } from "../../pipeline/state-providers/merge-state-results";

const near = buildForestCardFixture({
  directDistanceKm: 10, distanceKm: 20, travelDurationMinutes: 25,
  facilities: { camping: true, camping_and_picnics: true }
});
const far = {
  ...near, id: "far", directDistanceKm: 15, distanceKm: null, travelDurationMinutes: null
};

describe.each([findNearestLegalSpot, findNearestLegalCampfireWithCamping])("%s", select => {
  it("never compares an unrouted direct distance to a driving estimate", () => {
    expect(select([far, near])).toMatchObject({ id: near.id, distanceKm: 20, travelDurationMinutes: 25 });
    expect(select([far])).toMatchObject({ distanceKm: 15, travelDurationMinutes: null });
  });

  it.each(["UNKNOWN", "BANNED"] as const)("skips %s status from either source", status => {
    expect(select([{ ...near, totalFireBanStatus: status }, far])?.id).toBe("far");
    const areas = [...near.areas, { ...near.areas[0]!, banStatus: status }];
    expect(select([{ ...near, areas }, far])?.id).toBe("far");
  });

  it("rejects explicit refusals and unverified interstate records even with two clear flags", () => {
    expect(select([{ ...near, facilities: { camping: true, campfireAllowed: false } }, far])?.id).toBe("far");
    for (const state of ["QLD", "VIC", "WA"] as const) {
      expect(select([{ ...near, state }, far])?.id).toBe("far");
    }
  });

  it("requires a known direct distance and excludes closed forests", () => {
    expect(select([{ ...near, closureStatus: "CLOSED" }, { ...far, directDistanceKm: null }])).toBeNull();
  });
});

it("keeps partially open forests discoverable but skips closed campsites", () => {
  const partial = buildForestCardFixture({
    ...near, closureStatus: "PARTIAL",
    closureImpactSummary: { campingImpact: "CLOSED", access2wdImpact: "NONE", access4wdImpact: "NONE" }
  });
  const facilities = [{ key: "camping_and_picnics", iconKey: "camping", label: "Camping", paramName: "camp" }];
  expect(findNearestLegalSpot([partial, far])?.id).toBe(near.id);
  expect(findNearestLegalCampfireWithCamping([partial, far], undefined, facilities)?.id).toBe("far");
  expect(findNearestLegalCampfireWithCamping([{ ...near, facilities: {} }])).toBeNull();
});

it.each([
  ["2026-12-20T12:59:59Z", "2026-12-20T13:00:00Z"],
  ["2026-06-20T13:59:59Z", "2026-06-20T14:00:00Z"],
  ["2026-10-03T14:15:00Z", "2026-10-04T13:00:00Z"]
])("expires the Sydney day containing %s at midnight", (fetchedAt, midnight) => {
  expect(snapshotExpiresAt({ fetchedAt, stale: false }, Date.parse(fetchedAt))).toBe(Date.parse(midnight));
});

it("does not renew archived data when either ban source predates Sydney midnight", () => {
  const old = "2026-12-20T12:59:59.000Z";
  const fresh = "2026-12-20T13:00:01.000Z";
  const now = Date.parse(fresh);
  expect(snapshotTime(old, fresh, now)).toEqual({ fetchedAt: old, stale: true });
  expect(snapshotTime(fresh, old, now)).toEqual({ fetchedAt: old, stale: true });
  expect(snapshotTime(fresh, fresh, now).stale).toBe(false);
  expect(() => snapshotTime("bad", fresh, now)).toThrow();
});

it("rejects stale, future and malformed timestamps", () => {
  const fetchedAt = "2026-01-02T00:00:00Z";
  expect(snapshotExpiresAt({ fetchedAt, stale: true }, Date.parse(fetchedAt))).toBe(0);
  expect(snapshotExpiresAt({ fetchedAt, stale: false }, 0)).toBe(0);
  expect(snapshotExpiresAt({ fetchedAt: "invalid", stale: false })).toBe(0);
});

it("replaces provider points and warnings on repeat runs, including provider failure", () => {
  const baseline = {
    forests: [near], fetchedAt: "2026-01-01T00:00:00Z", stale: false,
    sourceName: "NSW", warnings: ["local"], availableFacilities: [],
    matchDiagnostics: { unmatchedFacilitiesForests: [], fuzzyMatches: [] }
  };
  const results = [{ points: [{ ...far, state: "VIC" as const }], warnings: ["partial"] }];
  const merged = mergeStateResults(baseline, results);
  expect(merged.forests.map(point => point.state)).toEqual(["NSW", "VIC"]);
  expect(mergeStateResults(merged, results)).toEqual(merged);
  const failed = mergeStateResults(merged, [{ points: [], warnings: ["failed"] }]);
  expect(failed.forests.map(point => point.id)).toEqual([near.id]);
  expect(failed.warnings).toEqual(["local", "failed"]);
});
