import { fetchQueensland } from "../../pipeline/state-providers/qld/live";

export const onRequestGet: PagesFunction = async () => {
  const feed = await fetchQueensland((url, init) => fetch(url, {
    ...init, cf: { cacheEverything: true, cacheTtlByStatus: { "200": 90, "400-599": 0 } }
  }));
  return Response.json(feed, { headers: { "Cache-Control": "no-store" } });
};
