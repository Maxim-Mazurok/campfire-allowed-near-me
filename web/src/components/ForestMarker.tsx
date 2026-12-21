import { memo, useEffect } from "react";
import { CircleMarker, useMap } from "react-leaflet";
import { ForestCardContent } from "./ForestCardContent";
import { PopupShadowContainer } from "./PopupShadowContainer";
import type { FacilityDefinition, ForestPoint } from "../lib/api";
import { forestBelongsToArea } from "../lib/app-domain-forest";
import {
  getForestMarkerVisualOptions
} from "../lib/forest-marker-style";
import {
  getForestMarkerInteractionOptions
} from "../lib/forest-marker-interaction";
export type ForestWithCoordinates = ForestPoint & {
  latitude: number;
  longitude: number;
};

type MarkerSelectionTestWindow = Window & {
  campfireMarkerSelectionHandlers?: Record<string, () => void>;
  campfireLeafletMap?: ReturnType<typeof useMap>;
  campfireForestPopupLifecycle?: {
    mountCount: number;
    unmountCount: number;
  };
};

export const MapTestBridge = () => {
  const map = useMap();

  useEffect(() => {
    const markerSelectionTestWindow = window as MarkerSelectionTestWindow;
    markerSelectionTestWindow.campfireLeafletMap = map;

    return () => {
      if (markerSelectionTestWindow.campfireLeafletMap === map) {
        delete markerSelectionTestWindow.campfireLeafletMap;
      }
    };
  }, [map]);

  return null;
};

export type SelectedForestPopupState = {
  forest: ForestWithCoordinates;
  matchesFilters: boolean;
};

export const ForestPopupContent = ({
  forest,
  availableFacilities,
  avoidTolls,
  onHoveredAreaNameChange
}: {
  forest: ForestWithCoordinates;
  availableFacilities: FacilityDefinition[];
  avoidTolls: boolean;
  onHoveredAreaNameChange?: (hoveredAreaName: string | null) => void;
}) => {
  useEffect(() => {
    const markerSelectionTestWindow = window as MarkerSelectionTestWindow;
    const popupLifecycle = markerSelectionTestWindow.campfireForestPopupLifecycle ?? {
      mountCount: 0,
      unmountCount: 0
    };

    popupLifecycle.mountCount += 1;
    markerSelectionTestWindow.campfireForestPopupLifecycle = popupLifecycle;

    return () => {
      const currentPopupLifecycle = markerSelectionTestWindow.campfireForestPopupLifecycle ?? popupLifecycle;
      currentPopupLifecycle.unmountCount += 1;
      markerSelectionTestWindow.campfireForestPopupLifecycle = currentPopupLifecycle;
    };
  }, []);

  return (
    <PopupShadowContainer>
      <div className="forest-popup-card" data-testid="forest-popup-card">
        <ForestCardContent
          forest={forest}
          availableFacilities={availableFacilities}
          avoidTolls={avoidTolls}
          onHoveredAreaNameChange={onHoveredAreaNameChange}
        />
      </div>
    </PopupShadowContainer>
  );
};

export const ForestMarker = memo(({
  forest,
  matchesFilters,
  hoveredForestId,
  hoveredAreaName,
  selectForestPopup
}: {
  forest: ForestWithCoordinates;
  matchesFilters: boolean;
  hoveredForestId: string | null;
  hoveredAreaName: string | null;
  selectForestPopup: (selectedForestPopupState: SelectedForestPopupState) => void;
}) => {
  const isHoveredForest = hoveredForestId === forest.id;
  const isAreaHighlighted = hoveredAreaName !== null && forestBelongsToArea(forest, hoveredAreaName);
  const markerPaneName = isAreaHighlighted
    ? "area-highlighted-forests"
    : isHoveredForest
      ? "hovered-forest"
      : matchesFilters
        ? "matched-forests"
        : "unmatched-forests";
  const { markerRadius, markerPathOptions } = getForestMarkerVisualOptions({
    matchesFilters,
    isHoveredForest,
    isAreaHighlighted
  });
  const {
    displayMarkerInteractive,
    clickTargetMarkerRadius
  } = getForestMarkerInteractionOptions({
    matchesFilters,
    displayMarkerRadius: markerRadius
  });
  const selectForest = () => {
    selectForestPopup({
      forest,
      matchesFilters
    });
  };

  useEffect(() => {
    const markerSelectionTestWindow = window as MarkerSelectionTestWindow;
    const markerSelectionHandlers = markerSelectionTestWindow
      .campfireMarkerSelectionHandlers ?? (markerSelectionTestWindow.campfireMarkerSelectionHandlers = {});

    markerSelectionHandlers[forest.id] = selectForest;

    return () => {
      const currentMarkerSelectionHandlers = markerSelectionTestWindow.campfireMarkerSelectionHandlers;
      if (!currentMarkerSelectionHandlers) {
        return;
      }

      if (currentMarkerSelectionHandlers[forest.id] !== selectForest) {
        return;
      }

      delete currentMarkerSelectionHandlers[forest.id];
    };
  }, [forest.id, selectForest]);

  if (clickTargetMarkerRadius !== null) {
    return (
      <>
        <CircleMarker
          center={[forest.latitude, forest.longitude]}
          pane={markerPaneName}
          radius={markerRadius}
          pathOptions={markerPathOptions}
          interactive={displayMarkerInteractive}
        />
        <CircleMarker
          center={[forest.latitude, forest.longitude]}
          pane={markerPaneName}
          radius={clickTargetMarkerRadius}
          bubblingMouseEvents={false}
          pathOptions={{
            color: "transparent",
            fillColor: "transparent",
            opacity: 0.01,
            fillOpacity: 0.01,
            weight: 0
          }}
          eventHandlers={{
            click: selectForest
          }}
        />
      </>
    );
  }

  return (
    <CircleMarker
      center={[forest.latitude, forest.longitude]}
      pane={markerPaneName}
      radius={markerRadius}
      pathOptions={markerPathOptions}
      interactive={displayMarkerInteractive}
      bubblingMouseEvents={false}
      eventHandlers={{
        click: selectForest
      }}
    />
  );
});

ForestMarker.displayName = "ForestMarker";
