import type { BanStatus } from "../../../shared/contracts.js";
import { councilKey } from "../../../shared/queensland.js";

// PublicSafetyQld_Data web map d829169f8b4247caa7539db1060e863c, updated every 15 minutes.
const root = "https://services1.arcgis.com/vkTwD8kHw2woKBqV/arcgis/rest/services";
export const localLayer = root + "/LGAs_Firebans_Public_View/FeatureServer/0/query";
const emergencyLayer = root + "/StateOfEmergency_View/FeatureServer/0/query";

type Row = Record<string, unknown>;

function indexRows(raw: unknown, field: string) {
  const response = raw as { features: { attributes: Row }[]; error?: unknown; exceededTransferLimit?: boolean };
  if (response.error || response.exceededTransferLimit || !response.features?.length) {
    throw new Error("Missing or truncated QFD layer");
  }
  const rows = new Map<string, Row>();
  for (const { attributes } of response.features) {
    const key = attributes[field];
    if (typeof key !== "string" || !key.trim() || rows.has(councilKey(key))) {
      throw new Error("Invalid or duplicate QFD council");
    }
    rows.set(councilKey(key), attributes);
  }
  return rows;
}

export function localStatus(row: Row, now: number): BanStatus {
  const { HASFIREBAN: flag, DATE_FROM: from, DATE_TO: to } = row;
  if (flag === "No Fire Ban" && from === null && to === null) return "NOT_BANNED";
  if (flag !== "Fire Ban") return "UNKNOWN";
  // Dates may describe a partial council or a future order. Never infer clearance
  // from elapsed dates or recognise an exemption without an explicit rescission.
  if ((from !== null && (typeof from !== "number" || now < from)) ||
      (to !== null && (typeof to !== "number" || now >= to))) return "UNKNOWN";
  return "BANNED";
}

export async function fetchQfd(request: typeof fetch, now: number) {
  async function read(layer: string, fields: string, key: string) {
    const response = await request(layer + "?where=1%3D1&outFields=" + fields +
      "&returnGeometry=false&f=json", { signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error("QFD HTTP " + response.status);
    return indexRows(await response.json(), key);
  }
  const [bans, emergencies] = await Promise.allSettled([
    read(localLayer, "SHIRE_NAME,HASFIREBAN,DATE_FROM,DATE_TO", "SHIRE_NAME"),
    read(emergencyLayer, "LGA_Name,InStateOfEmergency", "LGA_Name")
  ]);
  const local = bans.status === "fulfilled" ? bans.value : new Map<string, Row>();
  const emergency = emergencies.status === "fulfilled" ? emergencies.value : new Map<string, Row>();
  const councils: Record<string, BanStatus> = {};
  for (const key of new Set([...local.keys(), ...emergency.keys()])) {
    const ban = localStatus(local.get(key) ?? {}, now);
    const order = emergency.get(key)?.InStateOfEmergency;
    councils[key] = order === "Yes" || ban === "BANNED" ? "BANNED"
      : order === "No" && ban === "NOT_BANNED" ? "NOT_BANNED" : "UNKNOWN";
  }
  return councils;
}
