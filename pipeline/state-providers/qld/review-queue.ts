import type { PersistedForestPoint, QueenslandRule } from "../../../shared/contracts.js";
import { ruleExpiry } from "../../../shared/queensland.js";
import { reviewedRule } from "./rules.js";

type Review = {
  url: string;
  reviewed: string;
  sites: { id: string; name: string; rule: QueenslandRule["rule"] }[];
};

// Start two weeks early so a blocked page can be tried again before expiry.
// Use current source rules even if a snapshot still has the previous review date.
export function dueReviews(points: PersistedForestPoint[], now = Date.now()) {
  const due = new Map<string, Review>();
  for (const point of points) {
    if (point.state !== "QLD") continue;
    const site = reviewedRule(point.id.replace(/^qld-/, ""));
    if (!site) continue;
    if (Date.parse(site.reviewed) <= now && ruleExpiry(site) > now + 14 * 86400_000) continue;
    const review: Review = due.get(site.url) ?? { url: site.url, reviewed: site.reviewed, sites: [] };
    review.sites.push({ id: point.id, name: point.forestName, rule: site.rule });
    due.set(site.url, review);
  }
  return [...due.values()].sort((a, b) => a.reviewed.localeCompare(b.reviewed));
}
