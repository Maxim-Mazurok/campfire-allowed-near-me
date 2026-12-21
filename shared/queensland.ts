import type { BanStatus, PersistedForestPoint, QueenslandRule } from "./contracts.js";

export const qfdUrl = "https://www.fire.qld.gov.au/safety-education/using-fire-outdoors/fire-bans-and-restrictions";
export const parkAlertsUrl = "https://parks.qld.gov.au/park-alerts";
export const campingDirectory = "https://parks.qld.gov.au/parks/campgrounds-a-z";
export const qldMaxAge = 5 * 60_000;

export interface ParkAlert {
  id: string;
  title: string;
  dates: string;
  parks: string[];
}
export interface QldFeed {
  checkedAt: number;
  councils: Record<string, BanStatus>;
  alerts: ParkAlert[];
  complete: boolean;
  oneAlertMissing?: boolean;
}

// A notice dropped between live polls may be the one missing from the index.
// A complete index can remove it again.
export function retainParkAlerts(next: QldFeed, previous?: QldFeed): QldFeed {
  if (next.complete || !previous?.alerts.length) return next;
  const ids = new Set(next.alerts.map(alert => alert.id));
  return { ...next, alerts: [...next.alerts, ...previous.alerts.filter(alert => !ids.has(alert.id))] };
}

export const councilKey = (name: string) =>
  name.trim().toUpperCase().replace(/^MORETON BAY REGIONAL$/, "MORETON BAY CITY");

const normalized = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export function validQldFeed(raw: unknown, now = Date.now()): raw is QldFeed {
  const feed = raw as QldFeed;
  return !!feed && Number.isFinite(feed.checkedAt) && feed.checkedAt <= now &&
    now - feed.checkedAt < qldMaxAge && typeof feed.complete === "boolean" &&
    !!feed.councils && Object.values(feed.councils).every(s => ["BANNED","NOT_BANNED","UNKNOWN"].includes(s)) &&
    Array.isArray(feed.alerts) &&
    (feed.oneAlertMissing == null || feed.oneAlertMissing === false ||
      (feed.oneAlertMissing === true && !feed.complete && feed.alerts.length > 0)) &&
    feed.alerts.every(a => !!a && /^\d+$/.test(a.id) &&
      typeof a.title === "string" && typeof a.dates === "string" && Array.isArray(a.parks) &&
      a.parks.length && a.parks.every((p: unknown) => typeof p === "string" && p.length > 0));
}

export function qldExpiry(point: PersistedForestPoint) {
  return (point.queensland?.checkedAt ?? 0) + qldMaxAge;
}

export function ruleExpiry(site: QueenslandRule | null) {
  return Date.parse(site?.reviewed ?? "") + 30 * 86400_000;
}

export const ruleText = {
  NO: "Campfires prohibited",
  BBQ: "Provided barbecues only",
  RING: "Provided fireplaces or fire rings only",
  CONDITIONAL: "Check QPWS fire conditions",
  UNKNOWN: "Campfire rules unverified"
};

export function isFireNotice(title: string) {
  return /fire prohibition|fire ban|campfires? (?:prohibited|banned)/i.test(title);
}

function relevant(alert: ParkAlert, park: string, name: string) {
  const target = normalized(park);
  const label = normalized(name);
  return (target && alert.parks.some(p => {
    const key = normalized(p);
    return key && (key.includes(target) || target.includes(key));
  })) || (label.length >= 10 && normalized(alert.title).includes(label));
}

// A park alert can affect a trail or just one campsite. Show it and suspend
// suggestions without asserting every campground in the park has closed.
export function refreshQueensland<T extends PersistedForestPoint>(point: T, feed: QldFeed | null,
  now = Date.now()): T {
  const info = point.queensland;
  if (!info) return point;
  const { site, council } = info;
  const status = council && feed ? feed.councils[councilKey(council)] ?? "UNKNOWN" : "UNKNOWN";
  const alerts = feed?.alerts.filter(a => relevant(a, site?.park ?? "", point.forestName));
  const notices: NonNullable<PersistedForestPoint["closureNotices"]> = alerts?.map(a => ({
    id: "qpws-" + a.id, title: a.title, detailUrl: parkAlertsUrl + "/" + a.id,
    listedAt: null, listedAtText: null, untilAt: null, untilText: a.dates,
    forestNameHint: point.forestName, status: "NOTICE" as const, tags: []
  })) ?? point.closureNotices ?? [];
  if (feed && !feed.complete) {
    for (const old of point.closureNotices ?? []) {
      if (!notices.some(n => n.id === old.id)) notices.push(old);
    }
  }
  const prohibited = site?.rule === "NO" || site?.rule === "BBQ";
  const fireAlert = notices.some(n => isFireNotice(n.title));
  const rule = site && Date.parse(site.reviewed) <= now && ruleExpiry(site) > now ? site.rule : "UNKNOWN";
  const oneAlertMissing = feed?.oneAlertMissing === true && !feed.complete && feed.alerts.length > 0;
  const updated = {
    ...point,
    queensland: { ...info, checkedAt: feed?.checkedAt, alertsComplete: feed?.complete ?? false, oneAlertMissing },
    areas: [{
      areaName: site?.park ?? council ?? "Queensland", areaUrl: site?.url ?? campingDirectory,
      banScope: "ALL", banStatus: prohibited ? "BANNED" : "UNKNOWN",
      banStatusText: prohibited ? ruleText[site!.rule] : fireAlert ? "Check QPWS fire prohibition" : ruleText[rule]
    }],
    totalFireBanStatus: status,
    totalFireBanStatusText: status === "BANNED" ? "QFD restriction in council area. Check declaration boundaries."
      : status === "NOT_BANNED" ? "No council ban or emergency reported by QFD. Check park rules."
      : "QFD status unverified",
    closureStatus: notices.length || (!feed?.complete && !oneAlertMissing) || !site ? "NOTICE" : "NONE",
    closureNotices: notices,
    facilities: { ...point.facilities, campfireAllowed: prohibited ? false : null }
  } satisfies PersistedForestPoint;
  if (qldEligibility(updated, now) !== "ELIGIBLE") return updated;
  return { ...updated, facilities: { ...updated.facilities, campfireAllowed: true },
    areas: updated.areas.map(a => ({ ...a, banStatus: "NOT_BANNED" as const })) };
}

export function qldEligibility(point: PersistedForestPoint, now: number) {
  const info = point.queensland;
  if (!info || !info.checkedAt || info.checkedAt > now || now >= qldExpiry(point)) return "UNKNOWN";
  if (point.totalFireBanStatus === "BANNED") return "PROHIBITED";
  if (point.totalFireBanStatus !== "NOT_BANNED" || !info.council || (!info.alertsComplete && !info.oneAlertMissing) ||
      point.closureStatus !== "NONE" || point.closureNotices?.length || !info.site ||
      !(Date.parse(info.collectedAt) <= now && now - Date.parse(info.collectedAt) < 36 * 3600_000) ||
      !(Date.parse(info.site.reviewed) <= now && ruleExpiry(info.site) > now)) return "UNKNOWN";
  return info.site.rule === "RING" ? "ELIGIBLE" : "UNKNOWN";
}
