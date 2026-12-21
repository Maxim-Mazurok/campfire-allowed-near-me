import { haversineDistanceKm } from "../../../shared/distance.js";
import { getForestImpactSummary } from "./app-domain-status";
import { getForestBanStatus } from "../../../shared/forest-helpers.js";
import type {
  FacilityDefinition,
  ForestApiResponse,
  ForestPoint,
  NearestForest,
  PersistedSnapshot
} from "../../../shared/contracts.js";

const SNAPSHOT_URL =
  import.meta.env.VITE_SNAPSHOT_URL ?? "/forests-snapshot.json";

/**
 * Compute haversine distances from user location and sort by distance.
 * Pure function — safe for useMemo.
 */
export const computeForestsWithDistances = (
  forests: ForestPoint[],
  userLocation: { latitude: number; longitude: number } | null
): ForestPoint[] => {
  if (!userLocation) {
    return forests;
  }

  const withDistances = forests.map((forest) => {
    const computedDistanceKm =
      forest.latitude !== null && forest.longitude !== null
        ? haversineDistanceKm(
            userLocation.latitude,
            userLocation.longitude,
            forest.latitude,
            forest.longitude
          )
        : null;

    return {
      ...forest,
      directDistanceKm: computedDistanceKm,
      distanceKm: null,
      travelDurationMinutes: null
    };
  });

  withDistances.sort((left, right) => {
    if (left.directDistanceKm === null) return right.directDistanceKm === null ? 0 : 1;
    if (right.directDistanceKm === null) return -1;
    return left.directDistanceKm - right.directDistanceKm;
  });

  return withDistances;
};

type Origin = { latitude: number; longitude: number };

export const isCampfireEligible = (forest: ForestPoint, campingKey?: string): boolean =>
  getForestBanStatus(forest.areas) === "NOT_BANNED" &&
  forest.totalFireBanStatus === "NOT_BANNED" &&
  forest.closureStatus !== "CLOSED" &&
  (!campingKey || (forest.facilities[campingKey] === true &&
    getForestImpactSummary(forest).campingImpact !== "CLOSED"));

// Only direct distances are comparable across the whole dataset. A route
// estimate can supplement the winning record, but cannot change its rank.
const nearestEligible = (
  forests: ForestPoint[],
  origin?: Origin,
  campingKey?: string
): NearestForest | null => {
  let nearest: NearestForest | null = null;
  let shortest = Infinity;
  for (const forest of forests) {
    if (!isCampfireEligible(forest, campingKey)) continue;
    const direct = forest.directDistanceKm ?? (
      origin && forest.latitude !== null && forest.longitude !== null
        ? haversineDistanceKm(origin.latitude, origin.longitude, forest.latitude, forest.longitude)
        : null
    );
    if (direct === null || !Number.isFinite(direct) || direct >= shortest) continue;
    shortest = direct;
    nearest = {
      id: forest.id,
      forestName: forest.forestName,
      distanceKm: forest.distanceKm ?? direct,
      travelDurationMinutes: forest.travelDurationMinutes
    };
  }
  return nearest;
};

export const findNearestLegalSpot = (forests: ForestPoint[], origin?: Origin) =>
  nearestEligible(forests, origin);

export const findNearestLegalCampfireWithCamping = (
  forests: ForestPoint[],
  origin?: Origin,
  availableFacilities?: FacilityDefinition[]
) => nearestEligible(forests, origin,
  availableFacilities?.find((facility) => facility.iconKey === "camping")?.key ?? "camping"
);

const transformSnapshotToApiResponse = (
  snapshot: PersistedSnapshot
): ForestApiResponse => {
  const forests: ForestPoint[] = snapshot.forests.map((forest) => ({
    ...forest,
    directDistanceKm: null,
    distanceKm: null,
    travelDurationMinutes: null
  }));

  return {
    fetchedAt: snapshot.fetchedAt,
    stale: snapshot.stale,
    sourceName: snapshot.sourceName,
    availableFacilities: snapshot.availableFacilities,
    availableClosureTags: snapshot.availableClosureTags,
    matchDiagnostics: snapshot.matchDiagnostics,
    closureDiagnostics: snapshot.closureDiagnostics,
    forests,
    nearestLegalSpot: null,
    warnings: snapshot.warnings
  };
};

export const fetchStaticSnapshot = async (
  signal?: AbortSignal
): Promise<ForestApiResponse> => {
  const response = await fetch(SNAPSHOT_URL, { signal });

  if (!response.ok) {
    throw new Error(`Failed to fetch forest data (HTTP ${response.status})`);
  }

  const snapshot = (await response.json()) as PersistedSnapshot;
  return transformSnapshotToApiResponse(snapshot);
};
