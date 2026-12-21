import { useCurrentDeclarations } from "./use-current-declarations";
import { useMemo, useState } from "react";
import type { NearestForest, ForestApiResponse } from "../api";
import type { UserLocation } from "../forests-query";
import { matchesForestFilters, type ForestFilterConfig } from "../forest-filter";
import type { AustralianState } from "../../../../shared/contracts.js";
import { useDrivingRoutes, mergeDrivingRoutes } from "./use-driving-routes";
import { findNearestLegalSpot, findNearestLegalCampfireWithCamping, computeForestsWithDistances } from "../static-snapshot";

export const useForestResults = (
  payload: ForestApiResponse | null,
  userLocation: UserLocation | null,
  filterConfig: ForestFilterConfig,
  avoidTolls: boolean,
  expired: boolean
) => {
  const rawSnapshotForests = useCurrentDeclarations(payload?.forests ?? []);

  const rawForests = useMemo(
    () => computeForestsWithDistances(rawSnapshotForests, userLocation),
    [rawSnapshotForests, userLocation]
  );

  const availableStates = useMemo(
    () => [...new Set(rawSnapshotForests.map(f => f.state ?? "NSW"))],
    [rawSnapshotForests]
  );
  const [selected, setStateFilter] = useState<AustralianState[]>([]);
  const stateFilter = useMemo(() => {
    const active = selected.filter(state => availableStates.includes(state));
    return active.length ? active : availableStates;
  }, [selected, availableStates]);
  const stateFilteredForests = useMemo(
    () => stateFilter.length === availableStates.length
      ? rawForests
      : rawForests.filter(f => stateFilter.includes(f.state ?? "NSW")),
    [rawForests, stateFilter, availableStates]
  );

  const matchingForestIds = useMemo(
    () => new Set(
      stateFilteredForests
        .filter(forest => !(expired && forest.state !== "VIC" && forest.state !== "QLD" &&
          filterConfig.totalFireBanFilterMode === "NOT_BANNED" &&
          filterConfig.solidFuelBanFilterMode === "NOT_BANNED"))
        .filter((forest) => matchesForestFilters(forest, filterConfig))
        .map((forest) => forest.id)
    ),
    [stateFilteredForests, filterConfig, expired]
  );

  // Select once, independent of the list filters and partial route coverage.
  const { nearest, camping, priorityForestIds } = useMemo(() => {
    const candidates = expired ? stateFilteredForests.filter(f => f.state === "VIC" || f.state === "QLD") : stateFilteredForests;
    const nearest = !userLocation ? null :
      findNearestLegalSpot(candidates, userLocation);
    const camping = !userLocation ? null :
      findNearestLegalCampfireWithCamping(candidates, userLocation, payload?.availableFacilities);
    const priorityForestIds = new Set<string>();
    if (nearest) priorityForestIds.add(nearest.id);
    if (camping) priorityForestIds.add(camping.id);
    return { nearest, camping, priorityForestIds };
  }, [expired, stateFilteredForests, userLocation, payload?.availableFacilities]);

  const { routesByForestId, routesError, quotaExhausted } = useDrivingRoutes({
    userLatitude: userLocation?.latitude ?? null,
    userLongitude: userLocation?.longitude ?? null,
    forests: stateFilteredForests,
    matchingForestIds,
    priorityForestIds,
    avoidTolls
  });

  const forests = useMemo(
    () => mergeDrivingRoutes(stateFilteredForests, routesByForestId),
    [stateFilteredForests, routesByForestId]
  );

  const withRoute = (spot: NearestForest | null) => {
    if (!spot) return null;
    const route = routesByForestId[spot.id];
    return route ? {
      ...spot, distanceKm: route.distanceKm, travelDurationMinutes: route.durationMinutes
    } : spot;
  };

  return {
    nearestLegalCampfire: withRoute(nearest),
    nearestLegalCampfireWithCamping: withRoute(camping),
    availableStates, stateFilter, setStateFilter, matchingForestIds,
    forests, routesError, quotaExhausted, hasDrivingRoutes: Object.keys(routesByForestId).length > 0
  };
};
