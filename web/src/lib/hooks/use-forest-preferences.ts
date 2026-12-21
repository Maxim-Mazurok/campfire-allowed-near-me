import { useState, useRef, useEffect } from "react";
import type { ForestApiResponse } from "../api";
import type { UserLocation } from "../forests-query";
import type { FilterPreset } from "../../components/FilterPanel";
import { SYDNEY_DEFAULT_LOCATION, type LocationSource } from "../location-constants";
import {
  type ForestListSortOption,
  type BanFilterMode,
  type BanScopeFilterMode,
  type ClosureStatusFilterMode,
  type TriStateMode,
  type UserPreferences
} from "../app-domain-types";
import {
  readUserPreferences,
  writeUserPreferences
} from "../app-domain-preferences";

export const useForestPreferences = (payload: ForestApiResponse | null) => {
  const availableFacilities = payload?.availableFacilities ?? [];
  const availableClosureTags = payload?.availableClosureTags ?? [];
  const initialPreferencesRef = useRef<UserPreferences | null>(null);
  const getInitialPreferences = (): UserPreferences => {
    if (initialPreferencesRef.current !== null) {
      return initialPreferencesRef.current;
    }

    const preferences = readUserPreferences();
    initialPreferencesRef.current = preferences;
    return preferences;
  };

  const [solidFuelBanFilterMode, setSolidFuelBanFilterMode] = useState<BanFilterMode>(
    () => getInitialPreferences().solidFuelBanFilterMode ?? "ALL"
  );
  const [solidFuelBanScopeFilterMode, setSolidFuelBanScopeFilterMode] = useState<BanScopeFilterMode>(
    () => getInitialPreferences().solidFuelBanScopeFilterMode ?? "ANYWHERE"
  );
  const [totalFireBanFilterMode, setTotalFireBanFilterMode] = useState<BanFilterMode>(
    () => getInitialPreferences().totalFireBanFilterMode ?? "ALL"
  );
  const [closureStatusFilterMode, setClosureStatusFilterMode] = useState<ClosureStatusFilterMode>(
    () => getInitialPreferences().closureStatusFilterMode ?? "ALL"
  );
  const [hasNoticesFilterMode, setHasNoticesFilterMode] = useState<TriStateMode>(
    () => getInitialPreferences().hasNoticesFilterMode ?? "ANY"
  );
  const [facilityFilterModes, setFacilityFilterModes] = useState<Record<string, TriStateMode>>(
    () => getInitialPreferences().facilityFilterModes ?? {}
  );
  const [closureTagFilterModes, setClosureTagFilterModes] = useState<Record<string, TriStateMode>>(
    () => getInitialPreferences().closureTagFilterModes ?? {}
  );
  const [impactCampingFilterMode, setImpactCampingFilterMode] = useState<TriStateMode>(
    () => getInitialPreferences().impactCampingFilterMode ?? "ANY"
  );
  const [impactAccess2wdFilterMode, setImpactAccess2wdFilterMode] = useState<TriStateMode>(
    () => {
      const stored = getInitialPreferences().impactAccess2wdFilterMode;
      return stored === "ANY" || stored === undefined ? "EXCLUDE" : stored;
    }
  );
  const [impactAccess4wdFilterMode, setImpactAccess4wdFilterMode] = useState<TriStateMode>(
    () => {
      const stored = getInitialPreferences().impactAccess4wdFilterMode;
      return stored === "ANY" || stored === undefined ? "EXCLUDE" : stored;
    }
  );
  const [userLocation, setUserLocation] = useState<UserLocation | null>(
    () => getInitialPreferences().userLocation ?? SYDNEY_DEFAULT_LOCATION
  );
  const [locationSource, setLocationSource] = useState<LocationSource>(
    () => getInitialPreferences().locationSource ?? (getInitialPreferences().userLocation ? "GEOLOCATION" : "DEFAULT_SYDNEY")
  );
  const [avoidTolls, setAvoidTolls] = useState<boolean>(
    () => getInitialPreferences().avoidTolls ?? true
  );
  const [forestListSortOption, setForestListSortOption] = useState<ForestListSortOption>(
    () => getInitialPreferences().forestListSortOption ?? "DIRECT_DISTANCE_ASC"
  );
  const handleSetUserLocation = (location: UserLocation | null) => {
    setUserLocation(location);
    if (location) {
      setLocationSource("GEOLOCATION");
    } else {
      setUserLocation(SYDNEY_DEFAULT_LOCATION);
      setLocationSource("DEFAULT_SYDNEY");
    }
  };

  const handleMapPinLocation = (location: UserLocation) => {
    setUserLocation(location);
    setLocationSource("MAP_PIN");
  };

  const facilitySignature = availableFacilities.map((facility) => facility.key).join("|");
  const closureTagSignature = availableClosureTags.map((tag) => tag.key).join("|");

  useEffect(() => {
    if (!payload) {
      return;
    }

    setFacilityFilterModes((current) => {
      const next: Record<string, TriStateMode> = {};
      for (const facility of availableFacilities) {
        next[facility.key] = current[facility.key] ?? "ANY";
      }
      return next;
    });
  }, [payload, facilitySignature]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!payload) {
      return;
    }

    setClosureTagFilterModes((current) => {
      const next: Record<string, TriStateMode> = {};
      for (const closureTag of availableClosureTags) {
        next[closureTag.key] = current[closureTag.key] ?? "ANY";
      }
      return next;
    });
  }, [payload, closureTagSignature]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    writeUserPreferences({
      solidFuelBanFilterMode,
      solidFuelBanScopeFilterMode,
      totalFireBanFilterMode,
      closureStatusFilterMode,
      hasNoticesFilterMode,
      facilityFilterModes,
      closureTagFilterModes,
      impactCampingFilterMode,
      impactAccess2wdFilterMode,
      impactAccess4wdFilterMode,
      userLocation,
      locationSource,
      avoidTolls,
      forestListSortOption
    });
  }, [
    solidFuelBanFilterMode,
    solidFuelBanScopeFilterMode,
    totalFireBanFilterMode,
    closureStatusFilterMode,
    hasNoticesFilterMode,
    facilityFilterModes,
    closureTagFilterModes,
    impactCampingFilterMode,
    impactAccess2wdFilterMode,
    impactAccess4wdFilterMode,
    userLocation,
    locationSource,
    avoidTolls,
    forestListSortOption
  ]);

  const setSingleFacilityMode = (key: string, mode: TriStateMode) => {
    setFacilityFilterModes((current) => ({
      ...current,
      [key]: mode
    }));
  };

  const toggleFacilityMode = (key: string, mode: Exclude<TriStateMode, "ANY">) => {
    setFacilityFilterModes((current) => ({
      ...current,
      [key]: current[key] === mode ? "ANY" : mode
    }));
  };

  const clearFacilityModes = () => {
    setFacilityFilterModes((current) =>
      Object.fromEntries(
        Object.keys(current).map((key) => [key, "ANY"])
      ) as Record<string, TriStateMode>
    );
  };

  const setSingleClosureTagMode = (key: string, mode: TriStateMode) => {
    setClosureTagFilterModes((current) => ({
      ...current,
      [key]: mode
    }));
  };

  const toggleClosureTagMode = (key: string, mode: Exclude<TriStateMode, "ANY">) => {
    setClosureTagFilterModes((current) => ({
      ...current,
      [key]: current[key] === mode ? "ANY" : mode
    }));
  };

  const clearClosureTagModes = () => {
    setClosureTagFilterModes((current) =>
      Object.fromEntries(
        Object.keys(current).map((key) => [key, "ANY"])
      ) as Record<string, TriStateMode>
    );
  };

  const applyFilterPreset = (preset: FilterPreset) => {
    setSolidFuelBanFilterMode("NOT_BANNED");
    setTotalFireBanFilterMode("NOT_BANNED");
    setHasNoticesFilterMode("ANY");
    clearClosureTagModes();
    clearFacilityModes();
    setImpactAccess2wdFilterMode("EXCLUDE");
    setImpactAccess4wdFilterMode("EXCLUDE");

    if (preset === "LEGAL_CAMPFIRE_CAMPING") {
      setImpactCampingFilterMode("EXCLUDE");
      setSolidFuelBanScopeFilterMode("CAMPS");
      setClosureStatusFilterMode("OPEN");
      const campingFacilityKey = availableFacilities.find(
        (facility) => facility.iconKey === "camping"
      )?.key ?? "camping";
      setSingleFacilityMode(campingFacilityKey, "INCLUDE");
    } else {
      setSolidFuelBanScopeFilterMode("ANYWHERE");
      setClosureStatusFilterMode("OPEN");
      setImpactCampingFilterMode("ANY");
    }
  };

  return {
    solidFuelBanFilterMode,
    setSolidFuelBanFilterMode,
    solidFuelBanScopeFilterMode,
    setSolidFuelBanScopeFilterMode,
    totalFireBanFilterMode,
    setTotalFireBanFilterMode,
    closureStatusFilterMode,
    setClosureStatusFilterMode,
    hasNoticesFilterMode,
    setHasNoticesFilterMode,
    facilityFilterModes,
    closureTagFilterModes,
    impactCampingFilterMode,
    setImpactCampingFilterMode,
    impactAccess2wdFilterMode,
    setImpactAccess2wdFilterMode,
    impactAccess4wdFilterMode,
    setImpactAccess4wdFilterMode,
    userLocation,
    locationSource,
    avoidTolls,
    setAvoidTolls,
    forestListSortOption,
    setForestListSortOption,
    handleSetUserLocation,
    handleMapPinLocation,
    setSingleFacilityMode,
    toggleFacilityMode,
    clearFacilityModes,
    setSingleClosureTagMode,
    toggleClosureTagMode,
    clearClosureTagModes,
    applyFilterPreset
  };
};
