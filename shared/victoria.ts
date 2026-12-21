import { TZDate } from "@date-fns/tz";
import type { BanStatus, ForestPoint, PersistedForestPoint } from "./contracts.js";

export const cfaSource = "https://www.cfa.vic.gov.au/cfa/rssfeed/tfbfdrforecast_rss.xml";
export const accessMap = "https://mapshare.vic.gov.au/webmap/publicaccess/";
export const cfaPage = "https://www.cfa.vic.gov.au/warnings-restrictions/total-fire-bans-and-ratings";
export const districtNames = [
  "Central", "East Gippsland", "Mallee", "North Central", "North East",
  "Northern Country", "South West", "West and South Gippsland", "Wimmera"
];

export interface VictoriaFeed {
  fetchedAt: string;
  publishedAt: number;
  districts: Record<string, BanStatus>;
}

export function declarationExpiry(fetched: number, published: number) {
  const midnight = new TZDate(fetched, "Australia/Melbourne").setHours(24, 0, 0, 0);
  return Math.min(midnight, fetched + 5 * 60_000, published + 15 * 60_000);
}

export function parseVictoriaFeed(raw: unknown, now = Date.now()): VictoriaFeed | null {
  const feed = raw as VictoriaFeed;
  if (!feed || typeof feed.fetchedAt !== "string" || !Number.isFinite(feed.publishedAt) ||
      !feed.districts || Object.keys(feed.districts).length !== districtNames.length) return null;
  const fetched = Date.parse(feed.fetchedAt);
  if (!(feed.publishedAt <= fetched && fetched <= now &&
      now < declarationExpiry(fetched, feed.publishedAt)) ||
      new TZDate(feed.publishedAt, "Australia/Melbourne").setHours(24,0,0,0) <= now) return null;
  return districtNames.every(name => ["UNKNOWN", "BANNED", "NOT_BANNED"].includes(feed.districts[name]!))
    ? feed : null;
}

export function withDeclaration(point: ForestPoint, feed: VictoriaFeed): ForestPoint {
  const evidence = point.victoria;
  const diagnostics = point.totalFireBanDiagnostics;
  if (!evidence || !diagnostics) return point;
  const name = districtNames.find(n => n.toUpperCase() === diagnostics.fireWeatherAreaName?.toUpperCase());
  const status = name ? feed.districts[name] ?? "UNKNOWN" : "UNKNOWN";
  const validUntil = new Date(declarationExpiry(Date.parse(feed.fetchedAt), feed.publishedAt)).toISOString();
  return {
    ...point, victoria: { ...evidence, fetchedAt: feed.fetchedAt, validUntil },
    totalFireBanStatus: status,
    totalFireBanStatusText: status === "BANNED" ? "Total Fire Ban declared" :
      status === "NOT_BANNED" ? "No Total Fire Ban" : "CFA status unavailable",
    totalFireBanDiagnostics: { ...diagnostics, lookupCode: name ? "MATCHED" : "NO_AREA_MATCH" }
  };
}

export function siteExpiry(point: PersistedForestPoint) {
  // A daily layer may lag one release. Never renew its version by polling CFA.
  return Date.parse(point.victoria?.siteVersion ?? "") + 36 * 60 * 60_000;
}

// Grannys Flat closes from the Thursday following the second Monday in June
// through the Thursday preceding the first Tuesday in November (inclusive).
export function seasonalClosure(id: string, now: number) {
  const date = new TZDate(now, "Australia/Melbourne");
  const year = date.getFullYear();
  if (id === "vic-recweb-4697") {
    const june = new TZDate(year, 5, 1, "Australia/Melbourne");
    const november = new TZDate(year, 10, 1, "Australia/Melbourne");
    const start = june.setDate(11 + (8 - june.getDay()) % 7);
    const end = november.setDate(1 + (9 - november.getDay()) % 7 - 4);
    return now >= start && now < end;
  }
  return false;
}
