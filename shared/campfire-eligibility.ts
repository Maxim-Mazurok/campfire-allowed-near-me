import { qldEligibility, qldExpiry } from "./queensland.js";
import { seasonalClosure, siteExpiry } from "./victoria.js";
import type { PersistedForestPoint } from "./contracts.js";
import { getForestBanStatus } from "./forest-helpers.js";

type Point = PersistedForestPoint;

export const currentDeclaration = (point: Point, now = Date.now()) => {
  if (!point.state || point.state === "NSW") return point.totalFireBanStatus;
  if (point.state === "QLD") {
    return point.queensland?.checkedAt && point.queensland.checkedAt <= now && now < qldExpiry(point)
      ? point.totalFireBanStatus : "UNKNOWN";
  }
  const evidence = point.victoria;
  if (point.state !== "VIC" || !evidence ||
      !(Date.parse(evidence.fetchedAt) <= now && now < Date.parse(evidence.validUntil))) {
    return "UNKNOWN";
  }
  return point.totalFireBanStatus;
};

export function hasClearVictoriaAccess(point: Point, now = Date.now()) {
  const site = point.victoria;
  return !!site && !site.accessCaution && point.closureStatus === "NONE" &&
    !point.closureNotices?.length && !seasonalClosure(point.id, now) &&
    !!site.siteVersion && Date.parse(site.siteVersion) <= now && now < siteExpiry(point) &&
    (site.closureEvidence === "UNRECORDED" || (site.closureEvidence === "OPEN" && site.openConfirmed));
}

export const campfireEligibility = (point: Point, campingKey?: string, now = Date.now()) => {
  const state = point.state ?? "NSW";
  const campingClosed = point.closureImpactSummary
    ? point.closureImpactSummary.campingImpact === "CLOSED"
    : point.closureNotices?.some(n => n.structuredImpact?.campingImpact === "CLOSED");

  if (state === "VIC" && seasonalClosure(point.id, now)) return "CLOSED";
  if (point.closureStatus === "CLOSED" || ((campingKey || state === "VIC" || state === "QLD") && campingClosed)) {
    return "CLOSED";
  }
  if (point.facilities.campfireAllowed === false) return "PROHIBITED";
  if (state === "QLD") {
    const decision = qldEligibility(point, now);
    if (decision !== "ELIGIBLE") return decision;
    if (point.facilities.campfireAllowed !== true || getForestBanStatus(point.areas) !== "NOT_BANNED") return "UNKNOWN";
    return campingKey && point.facilities[campingKey] !== true ? "NO_CAMPING" : "ELIGIBLE";
  }
  if (state !== "NSW" && state !== "VIC") return "UNKNOWN";
  const declaration = currentDeclaration(point, now);
  const local = getForestBanStatus(point.areas);
  if (declaration === "BANNED" || local === "BANNED") return "PROHIBITED";
  if (declaration !== "NOT_BANNED") return "UNKNOWN";
  if (state === "VIC") {
    if (!point.victoria?.stateForest || !hasClearVictoriaAccess(point, now) ||
        point.facilities.campfireAllowed !== true ||
        point.totalFireBanDiagnostics?.lookupCode !== "MATCHED") return "UNKNOWN";
  }
  if (local !== "NOT_BANNED") return "UNKNOWN";
  if (campingKey && point.facilities[campingKey] !== true) return "NO_CAMPING";
  return "ELIGIBLE";
};

export const isCampfireEligible = (point: Point, campingKey?: string) =>
  campfireEligibility(point, campingKey) === "ELIGIBLE";
