import { useQuery } from "@tanstack/react-query";
import { lazy, useMemo, useState } from "react";
import { Button, Group, Text } from "@mantine/core";
import { IconFlame, IconTent, IconFilter } from "@tabler/icons-react";
import { DeferredPanel } from "./components/DeferredPanel";
import { AppHeader } from "./components/AppHeader";
import { AppFooter } from "./components/AppFooter";
import { ForestListPanel } from "./components/ForestListPanel";
import { LocationStatusPanels } from "./components/LocationStatusPanels";
import { MapView } from "./components/MapView";
import { InfoTooltip } from "./components/InfoTooltip";
import { useLocation } from "./lib/hooks/use-refresh-and-location";
import { useSortFallback } from "./lib/hooks/use-sort-fallback";
import {
  buildForestsQueryKey,
  forestsQueryFn,
  toLoadErrorMessage
} from "./lib/forests-query";
import { useForestPreferences } from "./lib/hooks/use-forest-preferences";
import {
  type FireBanForestSortColumn,
  type SortDirection,
} from "./lib/app-domain-types";
import {
  buildFacilitiesForestUrl,
  buildTotalFireBanDetailsUrl
} from "./lib/app-domain-forest";
import { useForestResults } from "./lib/hooks/use-forest-results";
import { useSnapshotExpiry } from "./lib/hooks/use-snapshot-expiry";
import type { ForestFilterConfig } from "./lib/forest-filter";
import {
  renderFacilitiesMismatchWarningSummary,
  useWarningDialogData
} from "./lib/hooks/use-warning-dialog-data";

const FilterPanel = lazy(() => import("./components/FilterPanel")
  .then(module => ({ default: module.FilterPanel })));
const SettingsDialog = lazy(() => import("./components/SettingsDialog")
  .then(module => ({ default: module.SettingsDialog })));
const WarningsDialog = lazy(() => import("./components/WarningsDialog")
  .then(module => ({ default: module.WarningsDialog })));

export const App = () => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [warningsOpen, setWarningsOpen] = useState(false);
  const [fireBanForestTableOpen, setFireBanForestTableOpen] = useState(false);
  const [fireBanForestSortColumn, setFireBanForestSortColumn] =
    useState<FireBanForestSortColumn>("forestName");
  const [fireBanForestSortDirection, setFireBanForestSortDirection] =
    useState<SortDirection>("asc");
  const [hoveredForestId, setHoveredForestId] = useState<string | null>(null);
  const [hoveredAreaName, setHoveredAreaName] = useState<string | null>(null);
  const [advancedFiltersExpanded, setAdvancedFiltersExpanded] = useState(false);
  const forestsQueryKey = useMemo(
    () => buildForestsQueryKey(),
    []
  );
  const forestsQuery = useQuery({
    queryKey: forestsQueryKey,
    queryFn: forestsQueryFn,
    refetchInterval: 15 * 60_000
  });

  const payload = forestsQuery.data ?? null;
  const loading = forestsQuery.isPending;
  const {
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
  } = useForestPreferences(payload);
  const {
    locationError,
    requestLocation
  } = useLocation({
    userLocation,
    setUserLocation: handleSetUserLocation
  });
  const queryErrorMessage = toLoadErrorMessage(forestsQuery.error);

  const availableFacilities = useMemo(() => payload?.availableFacilities ?? [], [payload]);
  const availableClosureTags = useMemo(() => payload?.availableClosureTags ?? [], [payload]);

  const filterConfig = useMemo<ForestFilterConfig>(() => ({
    solidFuelBanFilterMode,
    solidFuelBanScopeFilterMode,
    totalFireBanFilterMode,
    closureStatusFilterMode,
    hasNoticesFilterMode,
    closureTagFilterModes,
    facilityFilterModes,
    impactCampingFilterMode,
    impactAccess2wdFilterMode,
    impactAccess4wdFilterMode,
    availableClosureTags,
    availableFacilities
  }), [
    solidFuelBanFilterMode,
    solidFuelBanScopeFilterMode,
    totalFireBanFilterMode,
    closureStatusFilterMode,
    hasNoticesFilterMode,
    closureTagFilterModes,
    facilityFilterModes,
    impactCampingFilterMode,
    impactAccess2wdFilterMode,
    impactAccess4wdFilterMode,
    availableClosureTags,
    availableFacilities
  ]);

  const expired = useSnapshotExpiry(payload);
  const {
    nearestLegalCampfire, nearestLegalCampfireWithCamping, availableStates,
    stateFilter, setStateFilter, matchingForestIds, forests, routesError, quotaExhausted, hasDrivingRoutes
  } = useForestResults(payload, userLocation, filterConfig, avoidTolls, expired);
  const presetsDisabled = !payload || (expired && !nearestLegalCampfire);
  const error = locationError ?? (payload ? null : queryErrorMessage);

  useSortFallback(hasDrivingRoutes, forestListSortOption, setForestListSortOption);

  const matchingForests = useMemo(
    () => forests.filter((forest) => matchingForestIds.has(forest.id)),
    [forests, matchingForestIds]
  );

  const mappableMatchingForestCount = matchingForests.filter((forest) => forest.latitude !== null && forest.longitude !== null).length;
  const mappableForestCount = forests.filter((forest) => forest.latitude !== null && forest.longitude !== null).length;
  const {
    warningCount: baseWarningCount,
    hasUnmappedForestWarning,
    unmappedForests,
    hasUnknownTotalFireBanWarning,
    forestsWithUnknownTotalFireBan,
    generalWarnings: baseGeneralWarnings,
    hasFacilitiesMismatchWarning,
    matchDiagnostics,
    facilitiesMismatchWarningSummary,
    hasFuzzyMatchesWarning,
    fuzzyMatchesWarningText,
    getFireBanAreaUrl,
    closureDiagnostics,
    fireBanPageForests,
    sortedFireBanPageForests,
    getUnmappedForestLink
  } = useWarningDialogData({
    forests,
    payload,
    fireBanForestSortColumn,
    fireBanForestSortDirection
  });

  const runtimeErrors = [
    ...(routesError
      ? [`Driving routes unavailable — showing straight-line distances instead. ${routesError}`]
      : []),
    ...(quotaExhausted
      ? ["Daily driving route quota reached — some forests show straight-line distance estimates."]
      : [])
  ];
  const generalWarnings = baseGeneralWarnings;
  const warningCount = baseWarningCount + runtimeErrors.length;
  const closeSettingsDialog = () => { setSettingsOpen(false); };
  const openSettingsDialog = () => {
    setSettingsOpen(true);
    setWarningsOpen(false);
    setFireBanForestTableOpen(false);
  };
  const openWarningsDialog = () => {
    setSettingsOpen(false);
    setWarningsOpen(true);
    setFireBanForestTableOpen(false);
  };
  const closeWarningsDialog = () => {
    setWarningsOpen(false);
    setFireBanForestTableOpen(false);
  };
  const openFireBanForestTable = () => { setFireBanForestTableOpen(true); };
  const closeFireBanForestTable = () => { setFireBanForestTableOpen(false); };
  const toggleFireBanForestSort = (column: FireBanForestSortColumn) => {
    if (fireBanForestSortColumn === column) {
      setFireBanForestSortDirection((current) => (current === "asc" ? "desc" : "asc"));
      return;
    }

    setFireBanForestSortColumn(column);
    setFireBanForestSortDirection("asc");
  };
  const fireBanForestTableSortLabel = fireBanForestSortDirection === "asc" ? "A-Z" : "Z-A";

  return (
    <main className="app-shell">
      <AppHeader
        warningCount={warningCount}
        onOpenSettings={openSettingsDialog}
        onOpenWarnings={openWarningsDialog}
        snapshotFetchedAt={payload?.fetchedAt ?? null}
      />

      <LocationStatusPanels
        expired={expired}
        loading={loading}
        payload={payload}
        userLocation={userLocation}
        locationSource={locationSource}
        nearestLegalCampfire={nearestLegalCampfire}
        nearestLegalCampfireWithCamping={nearestLegalCampfireWithCamping}
        onRequestLocation={requestLocation}
        allForests={forests}
        avoidTolls={avoidTolls}
      />

      <DeferredPanel name="settings" opened={settingsOpen} onClose={closeSettingsDialog}>
        <SettingsDialog
          isOpen={settingsOpen}
          avoidTolls={avoidTolls}
          onClose={closeSettingsDialog}
          setAvoidTolls={setAvoidTolls}
        />
      </DeferredPanel>

      <DeferredPanel name="warnings" opened={warningsOpen} onClose={closeWarningsDialog}>
        <WarningsDialog
          isOpen={warningsOpen}
          warningCount={warningCount}
          closeWarningsDialog={closeWarningsDialog}
          warningSections={{
            hasUnmappedForestWarning,
            unmappedForests,
            getUnmappedForestLink,
            hasUnknownTotalFireBanWarning,
            forestsWithUnknownTotalFireBan,
            buildTotalFireBanDetailsUrl,
            runtimeErrors,
            generalWarnings,
            hasFacilitiesMismatchWarning,
            matchDiagnostics,
            facilitiesMismatchWarningSummary,
            renderFacilitiesMismatchWarningSummary,
            openFireBanForestTable,
            buildFacilitiesForestUrl,
            hasFuzzyMatchesWarning,
            fuzzyMatchesWarningText,
            getFireBanAreaUrl,
            closureDiagnostics
          }}
          fireBanForestTable={{
            fireBanForestTableOpen,
            closeFireBanForestTable,
            fireBanPageForests,
            sortedFireBanPageForests,
            fireBanForestSortColumn,
            fireBanForestTableSortLabel,
            toggleFireBanForestSort
          }}
        />
      </DeferredPanel>
      <section className={`layout${advancedFiltersExpanded ? "" : " layout--no-filters"}`}>
        {advancedFiltersExpanded ? (
          <DeferredPanel name="filters">
            <FilterPanel
              availableStates={availableStates}
              stateFilter={stateFilter}
              setStateFilter={setStateFilter}
              solidFuelBanFilterMode={solidFuelBanFilterMode}
              setSolidFuelBanFilterMode={setSolidFuelBanFilterMode}
              solidFuelBanScopeFilterMode={solidFuelBanScopeFilterMode}
              setSolidFuelBanScopeFilterMode={setSolidFuelBanScopeFilterMode}
              totalFireBanFilterMode={totalFireBanFilterMode}
              setTotalFireBanFilterMode={setTotalFireBanFilterMode}
              closureStatusFilterMode={closureStatusFilterMode}
              setClosureStatusFilterMode={setClosureStatusFilterMode}
              hasNoticesFilterMode={hasNoticesFilterMode}
              setHasNoticesFilterMode={setHasNoticesFilterMode}
              availableClosureTags={availableClosureTags}
              closureTagFilterModes={closureTagFilterModes}
              clearClosureTagModes={clearClosureTagModes}
              toggleClosureTagMode={toggleClosureTagMode}
              setSingleClosureTagMode={setSingleClosureTagMode}
              impactCampingFilterMode={impactCampingFilterMode}
              setImpactCampingFilterMode={setImpactCampingFilterMode}
              impactAccess2wdFilterMode={impactAccess2wdFilterMode}
              setImpactAccess2wdFilterMode={setImpactAccess2wdFilterMode}
              impactAccess4wdFilterMode={impactAccess4wdFilterMode}
              setImpactAccess4wdFilterMode={setImpactAccess4wdFilterMode}
              availableFacilities={availableFacilities}
              facilityFilterModes={facilityFilterModes}
              clearFacilityModes={clearFacilityModes}
              toggleFacilityMode={toggleFacilityMode}
              setSingleFacilityMode={setSingleFacilityMode}
            />
          </DeferredPanel>
        ) : null}

        <section
          className="panel map-panel"
          data-testid="map-panel"
          data-hovered-forest-id={hoveredForestId ?? ""}
        >
          <Group gap={6} wrap="wrap" mb={8} className="map-presets-row">
            <Group gap={4} align="center" wrap="nowrap">
              <Button
                variant="outline"
                color="orange.9"
                size="xs"
                leftSection={<IconFlame size={14} />}
                disabled={presetsDisabled}
                onClick={() => applyFilterPreset("LEGAL_CAMPFIRE")}
                data-testid="preset-legal-campfire"
              >
                Find legal campfire spot
              </Button>
              <InfoTooltip
                label="Sets: campfire allowed + no Total Fire Ban + forest open + no 2WD/4WD access warnings. Shows forests where you can legally light a campfire right now."
                width={320}
                position="bottom"
                iconSize={12}
              />
            </Group>
            <Group gap={4} align="center" wrap="nowrap">
              <Button
                variant="outline"
                color="teal.9"
                size="xs"
                leftSection={<IconTent size={14} />}
                disabled={presetsDisabled}
                onClick={() => applyFilterPreset("LEGAL_CAMPFIRE_CAMPING")}
                data-testid="preset-legal-campfire-camping"
              >
                Legal campfire + camping
              </Button>
              <InfoTooltip
                label="Sets: campfire allowed in camps + no Total Fire Ban + forest open + camping facility present + no 2WD/4WD access or camping closure warnings. Finds forests where you can camp and have a campfire."
                width={320}
                position="bottom"
                iconSize={12}
              />
            </Group>
            <div className="map-presets-meta">
              <Button
                variant="subtle"
                size="compact-sm"
                leftSection={<IconFilter size={14} />}
                onClick={() => setAdvancedFiltersExpanded(!advancedFiltersExpanded)}
                data-testid="advanced-filters-toggle"
                style={{ fontWeight: 600 }}
              >
                {advancedFiltersExpanded ? "Hide filters" : "Show filters"}
              </Button>
              <Group gap={4} align="center" wrap="nowrap">
                <Text size="xs" c="dimmed" data-testid="mapped-count">
                  {matchingForests.length} of {forests.length}
                </Text>
                <InfoTooltip
                  label={`Showing ${mappableMatchingForestCount} matching mapped forests out of ${mappableForestCount} mapped forests.`}
                  width={260}
                  position="bottom"
                  iconSize={12}
                />
              </Group>
            </div>
          </Group>
          {loading ? <p>Loading forests...</p> : null}
          {error ? <p className="error">{error}</p> : null}
          {!loading && !error && mappableMatchingForestCount === 0 ? (
            <p className="warning-inline">
              No mapped forests match your current filters.
            </p>
          ) : null}
          {!loading && !error ? (
            <MapView
              forests={forests}
              matchedForestIds={matchingForestIds}
              userLocation={userLocation}
              locationSource={locationSource}
              availableFacilities={availableFacilities}
              avoidTolls={avoidTolls}
              hoveredForestId={hoveredForestId}
              hoveredAreaName={hoveredAreaName}
              onHoveredAreaNameChange={setHoveredAreaName}
              onMapPinLocation={(latitude, longitude) => handleMapPinLocation({ latitude, longitude })}
            />
          ) : null}
        </section>

        <ForestListPanel
          matchingForests={matchingForests}
          availableFacilities={availableFacilities}
          avoidTolls={avoidTolls}
          hoveredForestId={hoveredForestId}
          onHoveredForestIdChange={setHoveredForestId}
          hoveredAreaName={hoveredAreaName}
          onHoveredAreaNameChange={setHoveredAreaName}
          forestListSortOption={forestListSortOption}
          onForestListSortOptionChange={setForestListSortOption}
          hasDrivingRoutes={hasDrivingRoutes}
        />
      </section>
      <AppFooter />
    </main>
  );
};
