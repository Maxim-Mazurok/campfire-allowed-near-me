import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { fetchCfaFireBans } from "../../pipeline/state-providers/vic/fire-ban-provider.js";
import { VictoriaStateProvider } from "../../pipeline/state-providers/vic/forest-provider.js";
import { matchPolygon } from "../../pipeline/state-providers/vic/datavic";
import { campfireEligibility } from "../../shared/campfire-eligibility";


beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-20T13:10:00Z"));
});
afterEach(() => { vi.useRealTimers(); });

// ---------------------------------------------------------------------------
// CFA RSS feed test fixtures
// ---------------------------------------------------------------------------

const buildCfaRss = (districts: Array<{ name: string; ban: string; fdr?: string }>) => {
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel><pubDate>Sun, 20 Dec 2026 13:09:00 GMT</pubDate>
    <item><title>Tuesday, 22 December 2026</title><description>Tomorrow</description></item>
    <item>
      <title>Monday, 21 December 2026</title>
      <description><![CDATA[<p>Total Fire Ban</p><p>${districts.map((d) => `${d.name}: ${d.ban}`).join("<br>")}</p><p>Fire Danger Rating</p>
${districts
  .filter((d) => d.fdr)
  .map((d) => `${d.name}: ${d.fdr}`)
  .join("\n")}
]]></description>
    </item>
  </channel>
</rss>`;
};

const mockFetch = (responseText: string, status = 200): typeof fetch => {
  return vi.fn().mockResolvedValue({
    ok: status === 200,
    status,
    text: async () => responseText,
    json: async () => JSON.parse(responseText),
  }) as unknown as typeof fetch;
};

// ---------------------------------------------------------------------------
// CFA fire ban provider tests
// ---------------------------------------------------------------------------

describe("fetchCfaFireBans", () => {
  it("parses NO (not banned) status for a district", async () => {
    const xml = buildCfaRss([
      { name: "Central", ban: "NO - RESTRICTIONS MAY APPLY", fdr: "High" },
    ]);
    const result = await fetchCfaFireBans(mockFetch(xml));
    const central = result.districts.find((d) => d.name === "Central");
    expect(central?.banStatus).toBe("NOT_BANNED");
  });

  it("parses YES (banned) status for a district", async () => {
    const xml = buildCfaRss([{ name: "Mallee", ban: "YES", fdr: "Extreme" }]);
    const result = await fetchCfaFireBans(mockFetch(xml));
    const mallee = result.districts.find((d) => d.name === "Mallee");
    expect(mallee?.banStatus).toBe("BANNED");
  });

  it("returns all 9 VIC districts even when some are missing from feed", async () => {
    const xml = buildCfaRss([{ name: "Central", ban: "NO - RESTRICTIONS MAY APPLY" }]);
    const result = await fetchCfaFireBans(mockFetch(xml));
    expect(result.districts).toHaveLength(9);
    const missing = result.districts.find((d) => d.name === "Mallee");
    expect(missing?.banStatus).toBe("UNKNOWN");
  });

  it("handles HTTP error gracefully with warning", async () => {
    const result = await fetchCfaFireBans(mockFetch("", 503));
    expect(result.districts).toHaveLength(0);
    expect(result.warnings.some((w) => w.includes("503"))).toBe(true);
  });

  it("handles network errors gracefully", async () => {
    const failFetch = vi.fn().mockRejectedValue(new Error("ECONNREFUSED")) as unknown as typeof fetch;
    const result = await fetchCfaFireBans(failFetch);
    expect(result.warnings.some((w) => w.includes("ECONNREFUSED"))).toBe(true);
    expect(result.districts).toHaveLength(0);
  });

  it("captures fire danger rating when present", async () => {
    const xml = buildCfaRss([
      { name: "East Gippsland", ban: "NO - RESTRICTIONS MAY APPLY", fdr: "Severe" },
    ]);
    const result = await fetchCfaFireBans(mockFetch(xml));
    const eg = result.districts.find((d) => d.name === "East Gippsland");
    expect(eg?.fireDangerRating).toBe("Severe");
  });
});


it("rejects duplicate declarations and wrong-day forecasts", async () => {
  const xml = buildCfaRss([{ name: "Central", ban: "YES" }, { name: "Central", ban: "NO" }]);
  expect((await fetchCfaFireBans(mockFetch(xml))).districts[0]?.banStatus).toBe("UNKNOWN");
  expect((await fetchCfaFireBans(mockFetch(xml.replace("21 December", "20 December")))).districts).toEqual([]);
});

const polygon = {
  geometry: { type: "MultiPolygon", coordinates: [[[[144,-38],[146,-38],[146,-36],[144,-36],[144,-38]]]] },
  properties: { tfb_district: "CENTRAL", mmgt_ongrd: "STATE FOREST", mmtgen: "STATE FOREST" }
};

function provider(fields = {}, districts = [polygon], land = [polygon], ban = "NO") {
  return new VictoriaStateProvider(async url => {
    const query = new URL(String(url)).searchParams;
    const layer = query.get("typeNames");
    if (!layer) return new Response(buildCfaRss([{ name: "Central", ban }]));
    const site = {
      geometry: { type: "Point", coordinates: [145,-37] },
      properties: { vers_date: "2026-12-20T00:00:00Z", serial_no: "42", name: "Camp", published: "Y", camping: "Y", bbq_wood: "Y",
        clos_stat: "OPEN", ...fields }
    };
    if (layer.endsWith("recweb_site")) {
      const second = query.get("startIndex") === "1";
      return Response.json({ numberMatched: 2, features: [second ? site : { ...site, geometry: null }] });
    }
    const features = layer.endsWith("plm25") ? land : districts;
    return Response.json({ numberMatched: features.length, features });
  });
}

describe("VictoriaStateProvider", () => {
  it("pages WFS sites, matches tenure and declaration, and expires independently", async () => {
    const { points } = await provider().fetchPoints();
    expect(points).toHaveLength(1);
    const site = points[0]!;
    expect(site).toMatchObject({
      id: "vic-recweb-42", state: "VIC", latitude: -37, longitude: 145,
      facilities: { bbqWood: true, camping_and_picnics: true }, totalFireBanStatus: "NOT_BANNED"
    });
    expect(campfireEligibility(site, "camping_and_picnics")).toBe("ELIGIBLE");
    vi.advanceTimersByTime(300000);
    expect(campfireEligibility(site)).toBe("UNKNOWN");
  });

  it("caps declarations at Melbourne midnight even on a summer day", async () => {
    vi.setSystemTime(new Date("2026-12-21T12:59:00Z"));
    const request = mockFetch(buildCfaRss([{ name: "Central", ban: "NO" }])
      .replace("Sun, 20 Dec 2026 13:09:00", "Mon, 21 Dec 2026 12:58:00"));
    const feed = await fetchCfaFireBans(request);
    expect(feed.districts[0]?.banStatus).toBe("NOT_BANNED");
    vi.advanceTimersByTime(60000);
    expect((await fetchCfaFireBans(request)).districts).toEqual([]);
  });

  it("retains full closures past planned reopening and preserves dates", async () => {
    const { points } = await provider({ clos_stat: "FULL CLOSURE", clos_open: "2026-01-01" }).fetchPoints();
    expect(points[0]?.closureNotices?.[0]?.untilAt).toBe("2026-01-01");
    expect(campfireEligibility(points[0]!)).toBe("CLOSED");
  });

  it("cannot clear site prohibitions or CFA bans with other evidence", async () => {
    const prohibited = await provider({ camping_c: "Campfires are not permitted." }).fetchPoints();
    expect(campfireEligibility(prohibited.points[0]!)).toBe("PROHIBITED");
    const banned = await provider({}, undefined, undefined, "YES").fetchPoints();
    expect(campfireEligibility(banned.points[0]!)).toBe("PROHIBITED");
  });

  it("keeps sites visible when opening status, district or tenure is uncertain", async () => {
    for (const instance of [provider({ clos_stat: null, clos_reas: "FIRE" }), provider({}, []),
      provider({}, [polygon, polygon]), provider({}, undefined, []), provider({ clos_stat: "PARTIAL" })]) {
      const { points } = await instance.fetchPoints();
      expect(campfireEligibility(points[0]!)).toBe("UNKNOWN");
    }
  });

  it("accepts a blank closure only with fresh, consistent access evidence", async () => {
    const { points } = await provider({ clos_stat: null }).fetchPoints();
    const site = points[0]!;
    expect(site.victoria?.openConfirmed).toBe(false);
    expect(campfireEligibility(site)).toBe("ELIGIBLE");
    for (const fields of [{ clos_reas: "FIRE" }, { clos_open: "2026-11-01" },
      { vers_date: "2026-01-01" }, { comments: "Seasonal closure" }]) {
      const result = await provider({ clos_stat: null, ...fields }).fetchPoints();
      expect(campfireEligibility(result.points[0]!)).toBe("UNKNOWN");
    }
  });

  it.each([
    ["Facilities include fireplaces and a wood-fired BBQ.", "ELIGIBLE"],
    ["The hut was rebuilt after a bushfire.", "ELIGIBLE"],
    ["No campfires. Picnic tables and fire pits are provided.", "PROHIBITED"],
    ["Fires only in designated fireplaces.", "UNKNOWN"],
    ["Campfires are not permitted during summer.", "UNKNOWN"],
    ["Gas stoves only.", "UNKNOWN"]
  ])("interprets %s", async (comments, expected) => {
    const { points } = await provider({ comments, clos_stat: null }).fetchPoints();
    expect(campfireEligibility(points[0]!, "camping_and_picnics")).toBe(expected);
  });

  it("rejects outer boundaries and holes", () => {
    const site = { id: "x", name: "x", fields: {}, coordinates: [145, -37] as [number, number] };
    const outer = [[144,-38],[146,-38],[146,-36],[144,-36],[144,-38]];
    const hole = [[144.5,-37.5],[144.5,-36.5],[145.5,-36.5],[145.5,-37.5],[144.5,-37.5]];
    const areas = [{ type: "Feature" as const, properties: {},
      geometry: { type: "Polygon" as const, coordinates: [outer, hole] } }];
    expect(matchPolygon(site, areas)).toBeUndefined();
    expect(matchPolygon({ ...site, coordinates: [144, -37] }, areas)).toBeUndefined();
    expect(matchPolygon({ ...site, coordinates: [144.25, -37] }, areas)).toEqual({});
  });

  it("skips unpublished and non-camping features and reports outages", async () => {
    expect((await provider({ published: "N" }).fetchPoints()).points).toEqual([]);
    expect((await provider({ camping: "N" }).fetchPoints()).points).toEqual([]);
    const failed = await new VictoriaStateProvider(mockFetch("", 503)).fetchPoints();
    expect(failed.warnings.join()).toContain("503");
    expect(failed.points).toEqual([]);
  });
});

describe("Victoria production refresh", () => {
  it("rejects stale, incomplete and previous-day declarations", async () => {
    const { parseVictoriaFeed, districtNames } = await import("../../shared/victoria");
    const valid = {
      fetchedAt: new Date().toISOString(), publishedAt: Date.now() - 60_000,
      districts: Object.fromEntries(districtNames.map(name => [name, "NOT_BANNED"]))
    };
    expect(parseVictoriaFeed(valid)).toEqual(valid);
    expect(parseVictoriaFeed({ ...valid, districts: {} })).toBeNull();
    expect(parseVictoriaFeed({ ...valid, publishedAt: Date.now() - 11 * 60_000 })).toBeNull();
    expect(parseVictoriaFeed(valid, Date.now() + 300_000)).toBeNull();
  });

  it("checks the Grannys Flat closure in Melbourne local time", async () => {
    const { seasonalClosure } = await import("../../shared/victoria");
    const closed = (time: string) => seasonalClosure("vic-recweb-4697", Date.parse(time));
    expect(closed("2026-06-10T13:59:59Z")).toBe(false);
    expect(closed("2026-06-10T14:00:00Z")).toBe(true);
    expect(closed("2026-10-29T12:59:59Z")).toBe(true);
    expect(closed("2026-10-29T13:00:00Z")).toBe(false);
  });
});
