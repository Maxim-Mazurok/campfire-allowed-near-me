import { declarationExpiry, accessMap, seasonalClosure } from "../../../shared/victoria.js";
import type { PersistedForestPoint } from "../../../shared/contracts.js";
import type { IStateProvider, StateProviderResult } from "../state-provider.js";
import { fetchCfaFireBans, type CfaFireBanSnapshot } from "./fire-ban-provider.js";
import { field, matchPolygon, readLayer, readSites, stateForestIds, type Site } from "./datavic.js";

const rulesUrl = "https://www.vic.gov.au/campfires-stoves-and-bbqs/";

function mapSite(site: Site, stateForest: boolean, district: string | null,
  forecast: CfaFireBanSnapshot): PersistedForestPoint {
  const { fields, name, id, coordinates: [longitude, latitude] } = site;
  const declaration = forecast.districts.find(d => d.name.toUpperCase() === district);
  const status = field(fields, "clos_stat")?.toUpperCase();
  const start = field(fields, "clos_start");
  const end = field(fields, "clos_open");
  const description = field(fields, "clos_desc");
  const reason = field(fields, "clos_reas");
  const closed = status === "FULL CLOSURE" || seasonalClosure(id, Date.now());
  const notice = closed || (status && status !== "OPEN") || description || start || end || reason;
  const openConfirmed = status === "OPEN" && !notice;
  const access = ["access_dsc", "comments", "camping_c"].map(k => field(fields, k)).join(" ");
  const accessCaution = /seasonal|closure|closed|inaccessible|restricted access/i.test(access) ||
    ["vic-recweb-5300", "vic-recweb-5585"].includes(id) ? "Check seasonal or restricted access" : null;
  const text = ["camping_c", "comments", "clos_desc"].map(key => field(fields, key)).join(" ");
  const prohibited = /\bno (?:open |camp ?|wood )?fires?\b|\bfires? (?:are )?(?:not (?:allowed|permitted)|prohibited|banned)|campfires? (?:are )?(?:not (?:allowed|permitted)|prohibited|banned)/i.test(text);
  const uncertain = /fire|stove|solid fuel|flame|charcoal/i.test(text);
  const allowed = prohibited ? false : stateForest && !uncertain ? true : null;
  const fetched = Date.parse(forecast.fetchedAt);
  const validUntil = new Date(declarationExpiry(fetched, forecast.publishedAt ?? 0)).toISOString();
  const bbq = (key: string) => fields[key] === "Y" || fields[key] === "1" ? true : null;
  return {
    id, state: "VIC", source: "DataVic (DEECA) Recreation Sites and Vicmap, CFA",
    victoria: { stateForest, openConfirmed, accessCaution,
      closureEvidence: closed ? "CLOSED" : notice || !("clos_stat" in fields) ? "CONFLICT"
        : openConfirmed ? "OPEN" : "UNRECORDED", fetchedAt: forecast.fetchedAt, validUntil,
      sourceUrl: forecast.sourceUrl, siteVersion: field(fields, "vers_date") },
    forestName: name, forestUrl: accessMap, latitude, longitude, geocodeName: name,
    areas: [{
      areaName: district ?? "Victoria", areaUrl: rulesUrl, banScope: "ALL",
      banStatus: prohibited ? "BANNED" : allowed && openConfirmed ? "NOT_BANNED" : "UNKNOWN",
      banStatusText: prohibited ? "Site prohibits campfires" : !stateForest ? "Land tenure unverified"
        : uncertain ? "Check site fire restrictions" : !openConfirmed ? "Opening status unverified"
        : "State forest campfire rules apply"
    }],
    totalFireBanStatus: declaration?.banStatus ?? "UNKNOWN",
    totalFireBanStatusText: declaration?.banStatusText ?? "CFA status unavailable",
    totalFireBanDiagnostics: {
      reason: district ? "Vicmap CFA district " + district : "No unique Vicmap district",
      lookupCode: !district ? "NO_AREA_MATCH" : declaration ? "MATCHED" : "MISSING_AREA_STATUS",
      fireWeatherAreaName: district, debug: []
    },
    facilities: {
      camping: true, camping_and_picnics: true, campfireAllowed: allowed,
      bbqGas: bbq("bbq_gas"), bbqElec: bbq("bbq_elec"), bbqPit: bbq("bbq_pit"), bbqWood: bbq("bbq_wood")
    },
    closureStatus: closed ? "CLOSED" : notice ? "NOTICE" : "NONE",
    closureNotices: notice ? [{
      id: id + "-closure", title: description ?? reason ?? status ?? "Check closure dates",
      detailText: reason, detailUrl: accessMap, listedAt: start, listedAtText: start,
      untilAt: end, untilText: end, forestNameHint: name,
      status: closed ? "CLOSED" : "NOTICE", tags: ["CAMPING"]
    }] : [],
    closureTags: notice ? { CAMPING: true } : {},
    closureImpactSummary: {
      campingImpact: closed ? "CLOSED" : openConfirmed ? "NONE" : "UNKNOWN",
      access2wdImpact: "UNKNOWN", access4wdImpact: "UNKNOWN"
    }
  };
}

export class VictoriaStateProvider implements IStateProvider {
  readonly stateCode = "VIC";
  readonly stateName = "Victoria";
  constructor(private readonly fetchImpl: typeof fetch = fetch) {}

  async fetchPoints(): Promise<StateProviderResult> {
    const warnings: string[] = [];
    let sites: Site[];
    try {
      sites = await readSites(this.fetchImpl, warnings);
      if (!sites.length) throw new Error("No published campsites");
    } catch (error) {
      return { points: [], warnings: [...warnings, "Victoria campsites unavailable: " + String(error)] };
    }

    const [land, districts] = await Promise.all([
      stateForestIds(this.fetchImpl, sites, warnings),
      readLayer(this.fetchImpl, "cfa_tfb_district").catch(error => {
        warnings.push("Vicmap districts unavailable: " + String(error));
        return [];
      })
    ]);
    const forecast = await fetchCfaFireBans(this.fetchImpl);
    warnings.push(...forecast.warnings);
    const points = sites.map(site => {
      let district: string | null = null;
      try {
        const polygon = matchPolygon(site, districts);
        district = polygon ? field(polygon, "tfb_district")?.toUpperCase() ?? null : null;
      } catch {
        warnings.push("Invalid district geometry for " + site.id);
      }
      return mapSite(site, land.has(site.id), district, forecast);
    });
    const overdue = points.filter(p => (p.closureNotices ?? []).some(n =>
      (n.untilAt && Date.parse(n.untilAt) <= Date.now()) || (n.listedAt && Date.parse(n.listedAt) > Date.now())));
    if (overdue.length) warnings.push(overdue.length + " Victorian closure dates conflict with notices. Restrictions retained.");
    const unconfirmed = points.filter(p => p.victoria?.closureEvidence === "CONFLICT");
    if (unconfirmed.length) warnings.push("Victorian sites with conflicting closure information: " + unconfirmed.length);
    const unmatched = points.filter(p => p.totalFireBanStatus === "UNKNOWN");
    if (unmatched.length) warnings.push(unmatched.length + " Victorian sites lack a verified CFA declaration.");
    return { points, warnings };
  }
}
