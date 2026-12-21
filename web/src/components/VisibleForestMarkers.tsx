import { useEffect, useMemo, useState } from "react";
import { Pane, Popup, useMap } from "react-leaflet";
import { ForestMarker, ForestPopupContent, type ForestWithCoordinates, type SelectedForestPopupState } from "./ForestMarker";
import type { FacilityDefinition } from "../lib/api";
import { forestBelongsToArea } from "../lib/app-domain-forest";
import {
  getUnmatchedMarkerLimitForZoom,
  selectClosestForestsToCenter
} from "../lib/map-marker-rendering";
import {
  buildSelectedForestPopupPosition,
  isSelectedForestStillAvailable
} from "../lib/forest-popup-behavior";
const MAP_BOUNDS_PADDING_FACTOR = 0.2;
type MapViewportSnapshot = {
  west: number;
  south: number;
  east: number;
  north: number;
  zoom: number;
  centerLatitude: number;
  centerLongitude: number;
};

const areMapViewportSnapshotsEqual = (
  leftMapViewportSnapshot: MapViewportSnapshot | null,
  rightMapViewportSnapshot: MapViewportSnapshot
): boolean => {
  if (!leftMapViewportSnapshot) {
    return false;
  }

  return (
    leftMapViewportSnapshot.west === rightMapViewportSnapshot.west &&
    leftMapViewportSnapshot.south === rightMapViewportSnapshot.south &&
    leftMapViewportSnapshot.east === rightMapViewportSnapshot.east &&
    leftMapViewportSnapshot.north === rightMapViewportSnapshot.north &&
    leftMapViewportSnapshot.zoom === rightMapViewportSnapshot.zoom &&
    leftMapViewportSnapshot.centerLatitude === rightMapViewportSnapshot.centerLatitude &&
    leftMapViewportSnapshot.centerLongitude === rightMapViewportSnapshot.centerLongitude
  );
};

export const VisibleForestMarkers = ({
  matchedForests,
  unmatchedForests,
  availableFacilities,
  avoidTolls,
  hoveredForestId,
  hoveredAreaName,
  onHoveredAreaNameChange
}: {
  matchedForests: ForestWithCoordinates[];
  unmatchedForests: ForestWithCoordinates[];
  availableFacilities: FacilityDefinition[];
  avoidTolls: boolean;
  hoveredForestId: string | null;
  hoveredAreaName: string | null;
  onHoveredAreaNameChange?: (hoveredAreaName: string | null) => void;
}) => {
  const map = useMap();
  const [mapViewportSnapshot, setMapViewportSnapshot] =
    useState<MapViewportSnapshot | null>(null);
  const [selectedForestPopupState, setSelectedForestPopupState] =
    useState<SelectedForestPopupState | null>(null);

  const readMapViewportSnapshot = (): MapViewportSnapshot => {
    const currentMapBounds = map.getBounds();
    const currentMapCenter = map.getCenter();
    const currentMapZoom = map.getZoom();

    return {
      west: currentMapBounds.getWest(),
      south: currentMapBounds.getSouth(),
      east: currentMapBounds.getEast(),
      north: currentMapBounds.getNorth(),
      zoom: currentMapZoom,
      centerLatitude: currentMapCenter.lat,
      centerLongitude: currentMapCenter.lng
    };
  };

  useEffect(() => {
    const refreshMapViewportSnapshot = () => {
      const nextMapViewportSnapshot = readMapViewportSnapshot();
      setMapViewportSnapshot((currentMapViewportSnapshot) => {
        if (areMapViewportSnapshotsEqual(currentMapViewportSnapshot, nextMapViewportSnapshot)) {
          return currentMapViewportSnapshot;
        }

        return nextMapViewportSnapshot;
      });
    };

    refreshMapViewportSnapshot();

    map.on("moveend", refreshMapViewportSnapshot);
    map.on("zoomend", refreshMapViewportSnapshot);
    map.on("resize", refreshMapViewportSnapshot);

    return () => {
      map.off("moveend", refreshMapViewportSnapshot);
      map.off("zoomend", refreshMapViewportSnapshot);
      map.off("resize", refreshMapViewportSnapshot);
    };
  }, [map]);

  const paddedVisibleMapBounds = useMemo(
    () => map.getBounds().pad(MAP_BOUNDS_PADDING_FACTOR),
    [map, mapViewportSnapshot]
  );
  const currentMapZoom = useMemo(() => map.getZoom(), [map, mapViewportSnapshot]);
  const currentMapCenter = useMemo(() => map.getCenter(), [map, mapViewportSnapshot]);

  const { visibleMatchedForests, renderedUnmatchedForests } = useMemo(() => {
    const nextVisibleMatchedForests: ForestWithCoordinates[] = [];
    const nextVisibleUnmatchedForests: ForestWithCoordinates[] = [];

    for (const forest of matchedForests) {
      if (paddedVisibleMapBounds.contains([forest.latitude, forest.longitude])) {
        nextVisibleMatchedForests.push(forest);
      }
    }

    for (const forest of unmatchedForests) {
      if (paddedVisibleMapBounds.contains([forest.latitude, forest.longitude])) {
        nextVisibleUnmatchedForests.push(forest);
      }
    }

    const unmatchedMarkerLimit = getUnmatchedMarkerLimitForZoom(currentMapZoom);
    if (
      unmatchedMarkerLimit === null ||
      nextVisibleUnmatchedForests.length <= unmatchedMarkerLimit
    ) {
      return {
        visibleMatchedForests: nextVisibleMatchedForests,
        renderedUnmatchedForests: nextVisibleUnmatchedForests
      };
    }

    return {
      visibleMatchedForests: nextVisibleMatchedForests,
      renderedUnmatchedForests: selectClosestForestsToCenter(
        nextVisibleUnmatchedForests,
        currentMapCenter.lat,
        currentMapCenter.lng,
        unmatchedMarkerLimit
      )
    };
  }, [
    matchedForests,
    unmatchedForests,
    paddedVisibleMapBounds,
    currentMapCenter.lat,
    currentMapCenter.lng,
    currentMapZoom
  ]);

  useEffect(() => {
    if (!selectedForestPopupState) {
      return;
    }

    const selectedForestStillExists = isSelectedForestStillAvailable({
      selectedForestId: selectedForestPopupState.forest.id,
      matchedForests,
      unmatchedForests
    });

    if (!selectedForestStillExists) {
      setSelectedForestPopupState(null);
    }
  }, [matchedForests, selectedForestPopupState, unmatchedForests]);

  // Keep the popup mounted during refresh but render the latest site's restrictions.
  const selectedId = selectedForestPopupState?.forest.id;
  const selectedForest = selectedId
    ? matchedForests.find(f => f.id === selectedId) ?? unmatchedForests.find(f => f.id === selectedId)
    : null;

  const selectedForestPopupPosition = useMemo(() => {
    return buildSelectedForestPopupPosition({
      selectedForestPopupSnapshot: selectedForestPopupState
    });
  }, [
    selectedForestPopupState?.forest.id,
    selectedForestPopupState?.forest.latitude,
    selectedForestPopupState?.forest.longitude
  ]);

  useEffect(() => {
    if (!selectedForestPopupPosition) {
      return;
    }

    map.panInside(selectedForestPopupPosition, {
      animate: true,
      padding: [220, 220]
    });
  }, [map, selectedForestPopupPosition]);

  return (
    <>
      <Pane name="unmatched-forests" style={{ zIndex: 610 }}>
        {renderedUnmatchedForests
          .filter((forest) => hoveredAreaName === null || !forestBelongsToArea(forest, hoveredAreaName))
          .map((forest) => (
            <ForestMarker
              key={forest.id}
              forest={forest}
              matchesFilters={false}
              hoveredForestId={hoveredForestId}
              hoveredAreaName={hoveredAreaName}
              selectForestPopup={setSelectedForestPopupState}
            />
          ))}
      </Pane>

      <Pane name="matched-forests" style={{ zIndex: 660 }}>
        {visibleMatchedForests
          .filter((forest) => hoveredAreaName === null || !forestBelongsToArea(forest, hoveredAreaName))
          .map((forest) => (
            <ForestMarker
              key={forest.id}
              forest={forest}
              matchesFilters={true}
              hoveredForestId={hoveredForestId}
              hoveredAreaName={hoveredAreaName}
              selectForestPopup={setSelectedForestPopupState}
            />
          ))}
      </Pane>

      {hoveredAreaName !== null ? (
        <Pane name="area-highlighted-forests" style={{ zIndex: 700 }}>
          {renderedUnmatchedForests
            .filter((forest) => forestBelongsToArea(forest, hoveredAreaName))
            .map((forest) => (
              <ForestMarker
                key={forest.id}
                forest={forest}
                matchesFilters={false}
                hoveredForestId={hoveredForestId}
                hoveredAreaName={hoveredAreaName}
                selectForestPopup={setSelectedForestPopupState}
              />
            ))}
          {visibleMatchedForests
            .filter((forest) => forestBelongsToArea(forest, hoveredAreaName))
            .map((forest) => (
              <ForestMarker
                key={forest.id}
                forest={forest}
                matchesFilters={true}
                hoveredForestId={hoveredForestId}
                hoveredAreaName={hoveredAreaName}
                selectForestPopup={setSelectedForestPopupState}
              />
            ))}
        </Pane>
      ) : null}

      <Pane name="hovered-forest" style={{ zIndex: 750 }} />

      <Pane name="selected-forest-popup" style={{ zIndex: 900 }} />

      {selectedForest && selectedForestPopupPosition ? (
        <Popup
          position={selectedForestPopupPosition}
          className="forest-popup"
          minWidth={420}
          maxWidth={510}
          autoPan={false}
          keepInView={false}
          pane="selected-forest-popup"
          eventHandlers={{
            remove: () => {
              setSelectedForestPopupState(null);
            }
          }}
        >
          <ForestPopupContent
            forest={selectedForest}
            availableFacilities={availableFacilities}
            avoidTolls={avoidTolls}
            onHoveredAreaNameChange={onHoveredAreaNameChange}
          />
        </Popup>
      ) : null}
    </>
  );
};
