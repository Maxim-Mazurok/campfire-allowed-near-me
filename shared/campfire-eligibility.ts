import { seasonalClosure, siteExpiry } from "./victoria.js";
import type { PersistedForestPoint } from "./contracts.js";
import { getForestBanStatus } from "./forest-helpers.js";

type Point = PersistedForestPoint;

export const currentDeclaration = (point: Point, now = Date.now()) => {
  if (!point.state || point.state === "NSW") return point.totalFireBanStatus;
  const evidence = point.victoria;
  if (point.state !== "VIC" || !evidence ||
      !(Date.parse(evidence.fetchedAt) <= now && now < Date.parse(evidence.validUntil))) {
    return "UNKNOWN";
  }
  return point.totalFireBanStatus;
};

export const campfireEligibility = (point: Point, campingKey?: string, now = Date.now()) => {
  const state = point.state ?? "NSW";
  const campingClosed = point.closureImpactSummary
    ? point.closureImpactSummary.campingImpact === "CLOSED"
    : point.closureNotices?.some(n => n.structuredImpact?.campingImpact === "CLOSED");

  if (state === "VIC" && seasonalClosure(point.id, now)) return "CLOSED";
  if (point.closureStatus === "CLOSED" || ((campingKey || state === "VIC") && campingClosed)) {
    return "CLOSED";
  }
  if (point.facilities.campfireAllowed === false) return "PROHIBITED";
  if (state !== "NSW" && state !== "VIC") return "UNKNOWN";
  const declaration = currentDeclaration(point, now);
  const local = getForestBanStatus(point.areas);
  if (declaration === "BANNED" || local === "BANNED") return "PROHIBITED";
  if (declaration !== "NOT_BANNED") return "UNKNOWN";
  if (state === "VIC") {
    const evidence = point.victoria;
    if (!evidence?.stateForest || evidence.accessCaution || point.facilities.campfireAllowed !== true ||
        point.closureStatus !== "NONE" || point.totalFireBanDiagnostics?.lookupCode !== "MATCHED" ||
        !(now < siteExpiry(point)) || Date.parse(evidence.siteVersion!) > now) return "UNKNOWN";
    if (evidence.closureEvidence === "UNRECORDED") return "CHECK_ACCESS";
    if (!evidence.openConfirmed || evidence.closureEvidence !== "OPEN") return "UNKNOWN";
  }
  if (local !== "NOT_BANNED") return "UNKNOWN";
  if (campingKey && point.facilities[campingKey] !== true) return "NO_CAMPING";
  return "ELIGIBLE";
};

export const isCampfireEligible = (point: Point, campingKey?: string) =>
  campfireEligibility(point, campingKey) === "ELIGIBLE";
