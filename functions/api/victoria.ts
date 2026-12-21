import { fetchCfaFireBans } from "../../pipeline/state-providers/vic/fire-ban-provider";
import { cfaSource, parseVictoriaFeed } from "../../shared/victoria";

// Only this fixed upstream is reachable. Cache the upstream XML at the edge,
// while every response to a visitor carries the original publication deadline.
export const onRequestGet: PagesFunction = async () => {
  const feed = await fetchCfaFireBans((_url, init) => fetch(cfaSource, {
    ...init,
    cf: { cacheEverything: true, cacheTtlByStatus: { "200": 60, "400-599": 0 } }
  }));
  const result = parseVictoriaFeed({
    publishedAt: feed.publishedAt,
    fetchedAt: feed.fetchedAt,
    districts: Object.fromEntries(feed.districts.map(d => [d.name, d.banStatus]))
  });
  const headers = { "Cache-Control": "no-store" };
  if (!result || !feed.districts.some(d => d.banStatus !== "UNKNOWN")) {
    console.warn("CFA declaration unavailable", feed.warnings);
    return Response.json({ error: "CFA declarations unavailable" }, { status: 503, headers });
  }
  return Response.json(result, { headers });
};
