import { booleanPointInPolygon } from "@turf/boolean-point-in-polygon";
import type { Feature, MultiPolygon, Polygon, Point } from "geojson";

type Row = Feature<Point | Polygon | MultiPolygon, Record<string, unknown>>;
type Layer = "recweb_site" | "cfa_tfb_district" | "plm25";
export type Site = { id: string; name: string; coordinates: [number, number]; fields: Row["properties"] };

export const field = (fields: Row["properties"], key: string) => {
  const value = fields[key];
  return typeof value === "string" ? value.trim() || null : null;
};

export async function readLayer(request: typeof fetch, layer: Layer, filter?: string) {
  const params = new URLSearchParams({
    service: "WFS", version: "2.0.0", request: "GetFeature",
    typeNames: "open-data-platform:" + layer, outputFormat: "application/json",
    srsName: "EPSG:4326", count: "1000"
  });
  if (filter) params.set("CQL_FILTER", filter);
  const rows: Row[] = [];
  const seen = new Set<string | number>();
  let matched: number | undefined;
  do {
    params.set("startIndex", String(rows.length));
    const response = await request("https://opendata.maps.vic.gov.au/geoserver/wfs?" + params,
      { signal: AbortSignal.timeout(60000) });
    if (!response.ok) throw new Error(layer + " HTTP " + response.status);
    const data = await response.json() as { features: Row[]; numberMatched: number };
    matched ??= data.numberMatched;
    if (!Number.isSafeInteger(matched) || matched !== data.numberMatched ||
        !Array.isArray(data.features) || (!data.features.length && matched !== 0)) {
      throw new Error("Incomplete DataVic layer " + layer);
    }
    for (const row of data.features) {
      if (row.id != null && seen.has(row.id)) throw new Error("Duplicate WFS feature " + row.id);
      if (row.id != null) seen.add(row.id);
      rows.push(row);
    }
    if (rows.length > matched) throw new Error("Inconsistent DataVic count " + layer);
  } while (rows.length < matched);
  return rows;
}

export async function readSites(request: typeof fetch, warnings: string[]) {
  const sites = new Map<string, Site>();
  const duplicates = new Set<string>();
  for (const { properties: fields, geometry } of await readLayer(request, "recweb_site")) {
    if (fields.camping !== "Y" || fields.published !== "Y") continue;
    const name = field(fields, "name");
    const serial = field(fields, "serial_no");
    const [lon, lat] = geometry?.type === "Point" ? geometry.coordinates : [];
    if (!name || !serial || typeof lon !== "number" || typeof lat !== "number" ||
        !(lon >= 140 && lon <= 151 && lat >= -40 && lat <= -33)) {
      warnings.push("Invalid DataVic camping record: " + (name ?? serial ?? "unnamed"));
      continue;
    }
    const id = "vic-recweb-" + serial;
    if (sites.has(id)) duplicates.add(id);
    sites.set(id, { id, name, coordinates: [lon, lat], fields });
  }
  for (const id of duplicates) {
    warnings.push("Duplicate campsite " + id);
    sites.delete(id);
  }
  return [...sites.values()];
}

// Require exactly one polygon and reject points on either an outer or hole boundary.
export function matchPolygon(site: Site, rows: Row[]) {
  let match: Row["properties"] | undefined;
  for (const { properties, geometry } of rows) {
    if (geometry?.type !== "MultiPolygon" && geometry?.type !== "Polygon") return;
    if (!booleanPointInPolygon(site.coordinates, geometry)) continue;
    if (match || !booleanPointInPolygon(site.coordinates, geometry, { ignoreBoundary: true })) return;
    match = properties;
  }
  return match;
}

export async function stateForestIds(request: typeof fetch, sites: Site[], warnings: string[]) {
  const ids = new Set<string>();
  // Limit query length and avoid downloading every public land polygon in Victoria.
  const ordered = [...sites].sort((a, b) => a.coordinates[0] - b.coordinates[0]);
  for (let i = 0; i < ordered.length; i += 50) {
    const batch = ordered.slice(i, i + 50);
    const points = batch.map(s => "(" + s.coordinates.join(" ") + ")").join(",");
    try {
      const polygons = await readLayer(request, "plm25", "INTERSECTS(geom,SRID=4326;MULTIPOINT(" + points + "))");
      for (const site of batch) {
        const land = matchPolygon(site, polygons);
        if (land?.mmgt_ongrd === "STATE FOREST" && land.mmtgen === "STATE FOREST") ids.add(site.id);
      }
    } catch (error) {
      warnings.push("Victoria land tenure lookup failed: " + String(error));
    }
  }
  return ids;
}
