import { booleanPointInPolygon } from "@turf/boolean-point-in-polygon";
import type { Feature, MultiPolygon, Polygon } from "geojson";
import type { PersistedForestPoint } from "../../../shared/contracts.js";
import { campingDirectory, refreshQueensland } from "../../../shared/queensland.js";
import type { IStateProvider, StateProviderResult } from "../state-provider.js";
import { localLayer } from "./fire-ban-provider.js";
import { fetchQueensland } from "./live.js";
import { reviewedRule } from "./rules.js";

const locations = "https://spatial-gis.information.qld.gov.au/arcgis/rest/services/Structure/PhysicalInfrastructure/MapServer/60/query";
const agency = "Department of Environment, Science and Innovation";
type Boundary = Feature<Polygon | MultiPolygon, { SHIRE_NAME: string }>;
type Site = {
  attributes: { feature_type: string; attribute_source: string; pfi: string; name: string };
  geometry: { x: number; y: number };
};

async function rows<T>(request: typeof fetch, layer: string, params: Record<string, string>): Promise<T[]> {
  const response = await request(layer + "?" + new URLSearchParams({ outSR: "4326", ...params }),
    { signal: AbortSignal.timeout(90000) });
  if (!response.ok) throw new Error("Queensland map HTTP " + response.status);
  const data = await response.json() as { features: T[]; exceededTransferLimit?: boolean; error?: unknown };
  if (data.error || data.exceededTransferLimit || !Array.isArray(data.features) || !data.features.length) {
    throw new Error("Invalid or truncated Queensland map data");
  }
  return data.features;
}

function prepare(boundaries: Boundary[]) {
  for (const feature of boundaries) {
    const { geometry, properties } = feature;
    if (feature.type !== "Feature" || !properties.SHIRE_NAME?.trim() || !["Polygon", "MultiPolygon"].includes(geometry.type)) {
      throw new Error("Invalid QFD polygon");
    }
    // Reject distant councils cheaply before testing the detailed coastline.
    const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
    let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity;
    for (const [outer] of polygons) {
      for (const [x, y] of outer!) {
        west = Math.min(west, x!);
        south = Math.min(south, y!);
        east = Math.max(east, x!);
        north = Math.max(north, y!);
      }
    }
    feature.bbox = [west, south, east, north];
  }
  return boundaries;
}

function match(site: Site, boundaries: Boundary[]) {
  const point = [site.geometry.x, site.geometry.y];
  const hits = boundaries.filter(b => booleanPointInPolygon(point, b));
  return hits.length === 1 && booleanPointInPolygon(point, hits[0]!, { ignoreBoundary: true })
    ? hits[0]!.properties.SHIRE_NAME : null;
}

export class QueenslandStateProvider implements IStateProvider {
  readonly stateCode = "QLD";
  readonly stateName = "Queensland";
  constructor(private readonly request: typeof fetch = fetch) {}

  async fetchPoints(): Promise<StateProviderResult> {
    const warnings: string[] = [];
    const [sites, boundaries, feed] = await Promise.all([
      rows<Site>(this.request, locations, {
        where: "feature_type LIKE '%Camp%'", outFields: "feature_type,attribute_source,pfi,name", f: "json"
      }),
      rows<Boundary>(this.request, localLayer, {
        where: "1=1", outFields: "SHIRE_NAME", f: "geojson"
      }).then(prepare).catch(() => {
        warnings.push("QFD council boundaries unavailable.");
        return [];
      }),
      fetchQueensland(this.request)
    ]);
    if (feed.oneAlertMissing) warnings.push("One QPWS alert is missing. Check park alerts before visiting Queensland sites.");
    else if (!feed.complete) warnings.push("QPWS park alert coverage incomplete. Check official alerts.");
    const collectedAt = new Date().toISOString();
    const points: PersistedForestPoint[] = [];
    const seen = new Set<string>();
    for (const location of sites) {
      const { attributes: a, geometry } = location;
      if (a.feature_type !== "Camping Ground" || a.attribute_source !== agency) continue;
      if (!/^\d+$/.test(a.pfi) || seen.has(a.pfi) || !a.name?.trim() ||
          !(geometry?.x >= 137 && geometry.x <= 155 && geometry.y >= -30 && geometry.y <= -9)) {
        throw new Error("Invalid or duplicate QSpatial campground");
      }
      seen.add(a.pfi);
      const site = reviewedRule(a.pfi) ?? null;
      const council = match(location, boundaries);
      points.push(refreshQueensland({
        id: "qld-" + a.pfi, state: "QLD", source: "State of Queensland · QSpatial, QPWS and QFD",
        forestName: a.name.trim(), forestUrl: site?.url ?? campingDirectory,
        geocodeName: a.name.trim(), latitude: geometry.y, longitude: geometry.x,
        queensland: { site, council, collectedAt }, areas: [],
        totalFireBanStatus: "UNKNOWN", totalFireBanStatusText: "QFD status unverified",
        facilities: { camping: true, camping_and_picnics: true }
      }, feed));
    }
    if (!points.length) throw new Error("No Queensland public campgrounds found");
    const unknown = points.filter(p => p.totalFireBanStatus === "UNKNOWN").length;
    if (unknown) warnings.push("QFD status unavailable for " + unknown + " Queensland sites.");
    return { points, warnings };
  }
}
