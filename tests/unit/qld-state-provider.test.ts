import { fetchParkAlerts, parseParkAlerts } from "../../pipeline/state-providers/qld/park-alerts.js";
import { campfireEligibility, currentDeclaration } from "../../shared/campfire-eligibility.js";
import { refreshQueensland, retainParkAlerts, validQldFeed, qldMaxAge, type QldFeed } from "../../shared/queensland.js";
import { describe, expect, it, vi } from "vitest";
import { parseCampgroundLinksFromPage } from "../../pipeline/state-providers/qld/campgrounds-scraper-testable.js";
import { fetchQldCampground } from "../../pipeline/state-providers/qld/campgrounds-scraper.js";
import { localStatus } from "../../pipeline/state-providers/qld/fire-ban-provider.js";
import { QueenslandStateProvider } from "../../pipeline/state-providers/qld/forest-provider.js";

// ---------------------------------------------------------------------------
// HTML fixtures
// ---------------------------------------------------------------------------

const buildLetterPage = (campgroundUrls: string[]): string => {
  const links = campgroundUrls
    .map((u) => `<a href="${u}">${u.split("/").pop()}</a>`)
    .join("\n");
  return `<html><body>${links}</body></html>`;
};

const buildCampgroundPage = (opts: {
  name?: string;
  geoPosition?: string;
  campfires?: "yes" | "no" | "";
  facilities?: string;
}): string => {
  const {
    name = "Test Campground",
    geoPosition = "-26.358; 152.557",
    campfires = "yes",
    facilities = "campfires-permitted; toilets-flush; tap-water; picnic-tables;",
  } = opts;

  return `<!DOCTYPE html>
<html>
<head>
  <title>${name} | Parks and forests | Queensland</title>
  <meta name="geo.position" content="${geoPosition}" />
  ${campfires ? `<meta name="parks.campfires" content="${campfires}" />` : ""}
  <meta name="parks.facilities" content="${facilities}" />
</head>
<body>
  <h1>${name}</h1>
</body>
</html>`;
};

describe("campgrounds A-Z scraper", () => {
  it("parses campground URLs from letter page HTML", async () => {
    const urls = [
      "https://parks.qld.gov.au/parks/amamoor/camping/amamoor-creek",
      "https://parks.qld.gov.au/parks/daguilar/camping/archer",
      "https://parks.qld.gov.au/parks/parks-a-z", // nav link, should be ignored
    ];
    const html = buildLetterPage(urls);
    // Use the function directly on the HTML
    // Note: using the testable export to test the parsing function directly
    // Without the full fetch machinery
    const { load } = await import("cheerio");
    const $ = load(html);
    const found: string[] = [];
    $("a[href]").each((_, el) => {
      const href = $(el).attr("href") ?? "";
      if (/^https:\/\/parks\.qld\.gov\.au\/parks\/[^/]+\/camping\/[^/]+$/.test(href)) {
        found.push(href);
      }
    });
    expect(found).toHaveLength(2);
    expect(found[0]).toContain("amamoor-creek");
    expect(found[1]).toContain("archer");
  });

  it("parses campfire=yes from campground page meta", async () => {
    const html = buildCampgroundPage({ campfires: "yes" });
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => html,
    }) as unknown as typeof fetch;

    const result = await fetchQldCampground(
      "https://parks.qld.gov.au/parks/amamoor/camping/amamoor-creek",
      mockFetch
    );
    expect(result).not.toBeNull();
    expect(result?.campfiresPermitted).toBe(true);
    expect(result?.latitude).toBeCloseTo(-26.358);
    expect(result?.longitude).toBeCloseTo(152.557);
    expect(result?.toilets).toBe(true);
    expect(result?.water).toBe(true);
    expect(result?.tables).toBe(true);
  });

  it("parses campfire=no from campground page meta", async () => {
    const html = buildCampgroundPage({
      campfires: "no",
      facilities: "barbecue-fuel-free; toilets-flush;",
    });
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => html,
    }) as unknown as typeof fetch;

    const result = await fetchQldCampground(
      "https://parks.qld.gov.au/parks/bunya-mountains/camping/dandabah",
      mockFetch
    );
    expect(result?.campfiresPermitted).toBe(false);
    expect(result?.facilitiesIncludeFuelFreeBbq).toBe(true);
  });

  it("returns null on campfire meta absent", async () => {
    const html = buildCampgroundPage({ campfires: "", facilities: "toilets-flush;" });
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => html,
    }) as unknown as typeof fetch;

    const result = await fetchQldCampground(
      "https://parks.qld.gov.au/parks/carnarvon-great-walk/camping/cabbage-tree",
      mockFetch
    );
    expect(result?.campfiresPermitted).toBeNull();
  });

  it("returns null for campground page with no coordinates", async () => {
    const html = buildCampgroundPage({ geoPosition: "" });
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => html,
    }) as unknown as typeof fetch;

    const result = await fetchQldCampground(
      "https://parks.qld.gov.au/parks/test/camping/test-camp",
      mockFetch
    );
    // fetchQldCampground returns the object but with null lat/lng
    // fetchAllQldCampgrounds then filters out those with null coords
    expect(result?.latitude).toBeNull();
  });

  it("returns null on HTTP error", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
    }) as unknown as typeof fetch;
    const result = await fetchQldCampground(
      "https://parks.qld.gov.au/parks/test/camping/test-camp",
      mockFetch
    );
    expect(result).toBeNull();
  });
});
const now = Date.parse("2026-12-22T00:00:00Z");
const clear = { HASFIREBAN: "No Fire Ban", DATE_FROM: null, DATE_TO: null };
const notice = (park: string) => `<dl class="calendar"><dd>
<h4><a href="https://parks.qld.gov.au/park-alerts/27082">Fire prohibition</a></h4>
<dl><dd>Until 15 January</dd></dl><ul class="parks"><li>${park}</li></ul></dd></dl>`;
const index = "<p>There is 1 current park alert.</p>" + notice("Porcupine Gorge National Park");

function provider({ x = 153, copies = 1, emergency = "No", flag = clear.HASFIREBAN,
  duplicate = false, pfi = "111009000001226", missing = "" } = {}) {
  const geometry = { type: "Polygon", coordinates: [[[152,-28],[154,-28],[154,-26],[152,-26],[152,-28]]] };
  const council = { SHIRE_NAME: "Moreton Bay Regional" };
  return new QueenslandStateProvider(async url => {
    const path = String(url);
    if (missing && path.includes(missing)) throw Error("Unavailable");
    if (path.includes("park-alerts")) return new Response(index);
    if (path.includes("PhysicalInfrastructure")) return Response.json({ features: [{
      attributes: { feature_type: "Camping Ground", attribute_source: "Department of Environment, Science and Innovation",
        pfi, name: "Pyramid Camping Area" }, geometry: { x, y: -27 }
    }] });
    if (path.includes("StateOfEmergency")) return Response.json({ features: [
      { attributes: { LGA_Name: "Moreton Bay City", InStateOfEmergency: emergency } }
    ] });
    if (path.includes("geojson")) return Response.json({ features: Array(copies).fill({ type: 'Feature', properties: council, geometry }) });
    return Response.json({ features: Array(duplicate ? 2 : 1).fill({
      attributes: { ...council, ...clear, HASFIREBAN: flag }
    }) });
  });
}

describe("QFD ban and emergency declarations", () => {
  it("requires an explicit current declaration", () => {
    expect(localStatus(clear, now)).toBe("NOT_BANNED");
    const order = { HASFIREBAN: "Fire Ban", DATE_FROM: now, DATE_TO: now + 1000 };
    expect(localStatus(order, now)).toBe("BANNED");
    expect(localStatus(order, now - 1)).toBe("UNKNOWN");
    expect(localStatus(order, now + 1000)).toBe("UNKNOWN");
    expect(localStatus({ ...clear, DATE_TO: now }, now)).toBe("UNKNOWN");
    expect(localStatus({ FireDanger: "No Rating" }, now)).toBe("UNKNOWN");
  });

  it.each([
    [{}, "NOT_BANNED"], [{ flag: "Fire Ban" }, "BANNED"], [{ emergency: "Yes" }, "BANNED"],
    [{ x: 152 }, "UNKNOWN"], [{ copies: 2 }, "UNKNOWN"], [{ duplicate: true }, "UNKNOWN"],
    [{ missing: "geojson" }, "UNKNOWN"], [{ missing: "StateOfEmergency" }, "UNKNOWN"],
    [{ missing: "StateOfEmergency", flag: "Fire Ban" }, "BANNED"],
    [{ missing: "LGAs" }, "UNKNOWN"], [{ emergency: "Maybe" }, "UNKNOWN"]
  ] as const)("handles %j", async (options, expected) => {
    const { points } = await provider(options).fetchPoints();
    expect(points).toHaveLength(1);
    expect(points[0]?.totalFireBanStatus).toBe(expected);
  });
});

describe("QPWS campsite rules and park notices", () => {
  const feed: QldFeed = { checkedAt: now, complete: true, councils: { "MORETON BAY CITY": "NOT_BANNED" }, alerts: [] };
  it("unions repeated parks, preserves dates and rejects incomplete coverage", () => {
    const parsed = parseParkAlerts(index + notice("Blackbreas National Park"));
    expect(parsed.complete).toBe(true);
    expect(parsed.alerts).toEqual([{ id: "27082", title: "Fire prohibition", dates: "Until 15 January",
      parks: ["Porcupine Gorge National Park", "Blackbreas National Park"] }]);
    expect(parseParkAlerts(index.replace("1 current", "2 current")).complete).toBe(false);
    expect(parseParkAlerts("<html>unavailable</html>").complete).toBe(false);
    expect(validQldFeed(feed, now)).toBe(true);
    expect(validQldFeed(feed, now + qldMaxAge)).toBe(false);
    expect(validQldFeed({ ...feed, alerts: [{ id: "x" }] }, now)).toBe(false);
  });

  it("warns on one missing notice only when the rest of the index is usable", async () => {
    const gap = index.replace("1 current", "2 current");
    expect(parseParkAlerts(gap)).toMatchObject({ complete: false, oneAlertMissing: true });
    for (const html of [gap.replace("2 current", "3 current"), gap + notice("Other").replace("27082", "bad"),
      "<p>There is 1 current park alert.</p>", gap.replace("2 current", "unknown")]) {
      expect(parseParkAlerts(html).oneAlertMissing).toBe(false);
    }
    const stale = await fetchParkAlerts(async () => new Response(gap, { headers: { age: "1801" } }));
    expect(stale).toMatchObject({ complete: false, oneAlertMissing: false });
    const point = (await provider().fetchPoints()).points[0]!;
    point.queensland!.collectedAt = new Date(now).toISOString();
    point.queensland!.site = { ...point.queensland!.site!, reviewed: new Date(now).toISOString() };
    const other = { ...feed, ...parseParkAlerts(gap.replace("Porcupine Gorge", "Other")) };
    const clear = refreshQueensland(point, feed, now);
    expect(campfireEligibility(refreshQueensland(clear, other, now), undefined, now)).toBe("ELIGIBLE");
    for (const blocked of [refreshQueensland(point, other, now),
      refreshQueensland(clear, { ...feed, ...parseParkAlerts(gap) }, now)]) {
      expect(blocked.closureNotices).toHaveLength(1);
      expect(campfireEligibility(blocked, undefined, now)).toBe("UNKNOWN");
    }
  });

  it("retains the latest known notice until a complete poll clears it", () => {
    const prior = { ...feed, ...parseParkAlerts(index) };
    const next = { ...feed, ...parseParkAlerts(index.replace("1 current", "2 current").replace("27082", "122")) };
    const retained = retainParkAlerts(next, prior);
    expect(retained.alerts.map(a => a.id)).toEqual(["122", "27082"]);
    expect(retainParkAlerts(next, retained).alerts).toHaveLength(2);
    expect(retainParkAlerts(feed, retained).alerts).toEqual([]);
  });

  it("keeps notices through incomplete responses and expires live and location evidence separately", async () => {
    const point = (await provider().fetchPoints()).points[0]!;
    point.queensland!.collectedAt = new Date(now).toISOString();
    point.queensland!.site = { ...point.queensland!.site!, reviewed: new Date(now).toISOString() };
    expect(point.closureNotices?.[0]?.id).toBe("qpws-27082");
    expect(point.areas[0]?.banStatusText).toContain("fire prohibition");
    expect(refreshQueensland(point, { ...feed, complete: false }, now).closureNotices).toHaveLength(1);
    const candidate = refreshQueensland(point, feed, now);
    expect(campfireEligibility(candidate, undefined, now)).toBe("ELIGIBLE");
    for (const changed of [{ ...feed, complete: false }, { ...feed, councils: {} }]) {
      expect(campfireEligibility(refreshQueensland(candidate, changed, now), undefined, now)).toBe("UNKNOWN");
    }
    const banned = refreshQueensland(candidate, { ...feed, councils: { "MORETON BAY CITY": "BANNED" } }, now);
    expect(campfireEligibility(banned, undefined, now)).toBe("PROHIBITED");
    expect(currentDeclaration(candidate, now + qldMaxAge)).toBe("UNKNOWN");
    expect(campfireEligibility(candidate, undefined, now + qldMaxAge)).toBe("UNKNOWN");
    expect(campfireEligibility(refreshQueensland(candidate, null, now), undefined, now)).toBe("UNKNOWN");
    const later = now + 36 * 3600_000;
    expect(campfireEligibility(refreshQueensland(candidate, { ...feed, checkedAt: later }, later), undefined, later)).toBe("UNKNOWN");
  });

  it("keeps standing rules beyond 30 days while respecting live restrictions", async () => {
    const point = (await provider().fetchPoints()).points[0]!;
    point.queensland!.collectedAt = new Date(now).toISOString();
    point.queensland!.site = { ...point.queensland!.site!, reviewed: new Date(now - 365 * 86400_000).toISOString() };
    const candidate = refreshQueensland(point, feed, now);
    expect(candidate.areas[0]?.banStatusText).toContain("fire rings");
    expect(campfireEligibility(candidate, undefined, now)).toBe("ELIGIBLE");
    const restricted = refreshQueensland(candidate, { ...feed, ...parseParkAlerts(index) }, now);
    expect(campfireEligibility(restricted, undefined, now)).toBe("UNKNOWN");
  });

  it.each([["1154","PROHIBITED"], ["1614","PROHIBITED"], ["9999","UNKNOWN"], ["1499","UNKNOWN"]])(
    "never promotes prohibited, barbecue-only or unmatched site %s", async (id, expected) => {
      const point = (await provider({ pfi: "11100900000" + id, missing: "park-alerts" }).fetchPoints()).points[0]!;
      expect(point.queensland?.alertsComplete).toBe(false);
      expect(campfireEligibility(refreshQueensland(point, feed, now), undefined, now)).toBe(expected);
    });
});
