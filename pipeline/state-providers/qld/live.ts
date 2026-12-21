import type { QldFeed } from "../../../shared/queensland.js";
import { fetchQfd } from "./fire-ban-provider.js";
import { fetchParkAlerts } from "./park-alerts.js";

export async function fetchQueensland(request: typeof fetch = fetch): Promise<QldFeed> {
  const checkedAt = Date.now();
  const [councils, index] = await Promise.all([
    fetchQfd(request, checkedAt),
    fetchParkAlerts(request).catch(() => ({ alerts: [], complete: false }))
  ]);
  return { checkedAt, councils, ...index };
}
