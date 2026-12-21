import { MissingAlertWarning } from "./QueenslandStatus";
import { IconCurrentLocation, IconCar } from "@tabler/icons-react";
import { Button, Group, Text } from "@mantine/core";
import { getForestImpactSummary } from "../lib/app-domain-status";
import { InfoTooltip } from "./InfoTooltip";
import type { ForestApiResponse, NearestForest } from "../lib/api";
import {
  buildGoogleMapsDrivingNavigationUrl,
  forestHasCoordinates,
  formatDriveSummary,
  isHttpUrl
} from "../lib/app-domain-forest";
import type { UserLocation } from "../lib/forests-query";
import type { LocationSource } from "../lib/location-constants";

export type LocationStatusPanelsProps = {
  expired?: boolean;
  loading: boolean;
  payload: ForestApiResponse | null;
  userLocation: UserLocation | null;
  locationSource: LocationSource;
  nearestLegalCampfire: NearestForest | null;
  nearestLegalCampfireWithCamping: NearestForest | null;
  onRequestLocation: () => void;
  allForests: ForestApiResponse["forests"];
  avoidTolls: boolean;
};

const NearestSpotCard = ({
  forest,
  label,
  allForests,
  avoidTolls
}: {
  forest: NearestForest;
  label: string;
  allForests: ForestApiResponse["forests"];
  avoidTolls: boolean;
}) => {
  const fullForest = allForests.find((candidate) => candidate.id === forest.id);
  const campingImpact = fullForest && getForestImpactSummary(fullForest).campingImpact;
  const forestUrl = fullForest?.forestUrl;
  const hasCoordinates = fullForest ? forestHasCoordinates(fullForest) : false;
  const navigationUrl = fullForest && hasCoordinates
    ? buildGoogleMapsDrivingNavigationUrl(fullForest)
    : null;

  const hasDrivingDistance = forest.travelDurationMinutes !== null;
  const distanceTooltipLabel = hasDrivingDistance
    ? `Google Maps driving estimate (Sat 10am, tolls: ${avoidTolls ? "avoid" : "allow"}).`
    : "Straight-line distance — driving route was not available.";

  return (
    <Group gap={6} align="center" wrap="nowrap">
      <Text size="sm">
        {label}:{" "}
        {navigationUrl ? (
          <a
            href={navigationUrl}
            className="forest-navigation-link nearest-spot-nav-link"
            target="_blank"
            rel="noreferrer"
            aria-label={`Navigate to ${forest.forestName}`}
            title="Open driving navigation in Google Maps"
          >
            <IconCar size={14} stroke={1.5} />
          </a>
        ) : null}
        <strong>
          {forestUrl && isHttpUrl(forestUrl) ? (
            <a
              href={forestUrl}
              className="forest-name-link"
              target="_blank"
              rel="noreferrer"
            >
              {forest.forestName}
            </a>
          ) : (
            forest.forestName
          )}
        </strong>{" "}
        <span className="muted" style={{ cursor: "help" }}>
            ({formatDriveSummary(forest.distanceKm, forest.travelDurationMinutes)}
            {hasDrivingDistance ? " driving" : " straight-line"})
          </span>
        <InfoTooltip label={distanceTooltipLabel} width={250} iconSize={12} />
        {fullForest?.queensland && (
          <Text span size="xs" c="dimmed"> Provided fireplaces or rings only. Check access, fuel rules and signs on site.</Text>
        )}
        {fullForest?.queensland?.oneAlertMissing && <>{" "}<MissingAlertWarning announce /></>}
        {fullForest?.victoria?.closureEvidence === "UNRECORDED" && (
          <Text span size="xs" c="dimmed"> No closure recorded. Check access and signs on site.</Text>
        )}
        {campingImpact && campingImpact !== "NONE" ? (
          <Text span size="xs" c="warning.8"> Camping impact: {campingImpact.toLowerCase()}. Check closure notices.</Text>
        ) : fullForest?.closureStatus === "PARTIAL" ? (
          <Text span size="xs" c="warning.8"> Partial closure. Check notices before visiting.</Text>
        ) : null}
      </Text>
    </Group>
  );
};

export const LocationStatusPanels = ({
  expired = false,
  loading,
  payload,
  userLocation,
  locationSource,
  nearestLegalCampfire,
  nearestLegalCampfireWithCamping,
  onRequestLocation,
  allForests,
  avoidTolls
}: LocationStatusPanelsProps) => {
  if (loading || !payload) {
    return null;
  }

  const isCampfireAndCampingSameForest =
    nearestLegalCampfire &&
    nearestLegalCampfireWithCamping &&
    nearestLegalCampfire.id === nearestLegalCampfireWithCamping.id;

  const locationLabel =
    locationSource === "GEOLOCATION"
      ? "Using your current location."
      : locationSource === "MAP_PIN"
        ? "Using location from map pin."
        : "Showing for Sydney. Click or long-tap on map to set location.";

  return (
    <section className="panel location-panel" data-testid="location-panel">
      <Group align="center" wrap="wrap" gap="xs" mb={nearestLegalCampfire ? 8 : 0}>
        <Button
          variant="filled"
          size="compact-sm"
          leftSection={<IconCurrentLocation size={16} />}
          onClick={onRequestLocation}
          data-testid="locate-btn"
        >
          Use my location
        </Button>
        <Text size="sm" c="dimmed">{locationLabel}</Text>
      </Group>

      {expired && !nearestLegalCampfire ? (
        <Text size="sm" c="warning.8" role="alert" data-testid="nearest-empty">
          NSW fire ban data is out of date. Map and list show the last snapshot.
          Check current restrictions before lighting a fire.
        </Text>
      ) : nearestLegalCampfire ? (
        <div data-testid="nearest-spot">
          <Text size="xs" c="dimmed">Ranked by straight-line distance</Text>
          <NearestSpotCard
            forest={nearestLegalCampfire}
            label="Closest legal campfire"
            allForests={allForests}
            avoidTolls={avoidTolls}
          />
          {isCampfireAndCampingSameForest ? (
            <Text size="xs" c="dimmed" ml={28}>
              This spot also has camping facilities.
            </Text>
          ) : nearestLegalCampfireWithCamping ? (
            <NearestSpotCard
              forest={nearestLegalCampfireWithCamping}
              label="Closest legal campfire + camping"
              allForests={allForests}
              avoidTolls={avoidTolls}
            />
          ) : null}
        </div>
      ) : (
        <Text size="sm" c="dimmed" mt={4} data-testid="nearest-empty">
          No legal campfire spot could be determined from currently mapped forests.
        </Text>
      )}
    </section>
  );
};
