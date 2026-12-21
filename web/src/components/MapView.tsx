import { memo, useCallback, useEffect, useMemo, useRef } from "react";
import {
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
  useMapEvents
} from "react-leaflet";
import L from "leaflet";
import { MapTestBridge, type ForestWithCoordinates } from "./ForestMarker";
import { VisibleForestMarkers } from "./VisibleForestMarkers";
import type { FacilityDefinition, ForestPoint } from "../lib/api";
import { SYDNEY_DEFAULT_LOCATION, type LocationSource } from "../lib/location-constants";

const DEFAULT_CENTER: [number, number] = [SYDNEY_DEFAULT_LOCATION.latitude, SYDNEY_DEFAULT_LOCATION.longitude];
const DEFAULT_ZOOM = 9;
const FitToUser = ({
  latitude,
  longitude,
  locationSource
}: {
  latitude: number;
  longitude: number;
  locationSource: LocationSource;
}) => {
  const map = useMap();
  const previousSourceReference = useRef<LocationSource | null>(null);

  useEffect(() => {
    const isFirstRender = previousSourceReference.current === null;
    const sourceChanged = previousSourceReference.current !== locationSource;
    previousSourceReference.current = locationSource;

    // When the user places a map pin (including the first click), never
    // change the zoom — they are interacting directly with the map.
    if (locationSource === "MAP_PIN") {
      return;
    }

    // For geolocation or default, only fly on source change (not coord-only changes).
    if (sourceChanged && (!isFirstRender || locationSource === "GEOLOCATION")) {
      map.setView([latitude, longitude], 8);
    }
  }, [latitude, longitude, map, locationSource]);

  return null;
};

const FitToForests = ({ forests }: { forests: ForestWithCoordinates[] }) => {
  const map = useMap();

  useEffect(() => {
    const points = forests.map((forest) => [forest.latitude, forest.longitude] as [number, number]);

    if (!points.length) {
      return;
    }

    map.fitBounds(points, { padding: [26, 26], maxZoom: 8 });
  }, [forests, map]);

  return null;
};

const LONG_TAP_DURATION_MILLISECONDS = 500;

const userPinIcon = L.divIcon({
  className: "user-pin-icon",
  html: `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="42" viewBox="0 0 32 42" fill="none">
    <path d="M16 0C7.163 0 0 7.163 0 16c0 12 16 26 16 26s16-14 16-26C32 7.163 24.837 0 16 0z" fill="#2b6cb0"/>
    <circle cx="16" cy="16" r="6" fill="white"/>
  </svg>`,
  iconSize: [32, 42],
  iconAnchor: [16, 42],
  popupAnchor: [0, -42]
});

const MapPinHandler = ({
  onPinLocation
}: {
  onPinLocation: (latitude: number, longitude: number) => void;
}) => {
  const longTapTimerReference = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTouchDeviceReference = useRef(false);

  const cancelLongTap = useCallback(() => {
    if (longTapTimerReference.current) {
      clearTimeout(longTapTimerReference.current);
      longTapTimerReference.current = null;
    }
  }, []);

  useMapEvents({
    click(event) {
      if (isTouchDeviceReference.current) {
        return;
      }

      onPinLocation(event.latlng.lat, event.latlng.lng);
    }
  });

  const map = useMap();

  useEffect(() => {
    const mapContainer = map.getContainer();

    const handleTouchStart = (event: TouchEvent) => {
      isTouchDeviceReference.current = true;

      if (event.touches.length !== 1) {
        cancelLongTap();
        return;
      }

      const touch = event.touches[0];
      if (!touch) {
        return;
      }
      const startX = touch.clientX;
      const startY = touch.clientY;

      longTapTimerReference.current = setTimeout(() => {
        const containerPoint = map.mouseEventToContainerPoint({
          clientX: startX,
          clientY: startY
        } as MouseEvent);
        const latitudeLongitude = map.containerPointToLatLng(containerPoint);
        onPinLocation(latitudeLongitude.lat, latitudeLongitude.lng);
        longTapTimerReference.current = null;
      }, LONG_TAP_DURATION_MILLISECONDS);
    };

    const handleTouchMove = () => {
      cancelLongTap();
    };

    const handleTouchEnd = () => {
      cancelLongTap();
    };

    mapContainer.addEventListener("touchstart", handleTouchStart, { passive: true });
    mapContainer.addEventListener("touchmove", handleTouchMove, { passive: true });
    mapContainer.addEventListener("touchend", handleTouchEnd, { passive: true });
    mapContainer.addEventListener("touchcancel", handleTouchEnd, { passive: true });

    return () => {
      cancelLongTap();
      mapContainer.removeEventListener("touchstart", handleTouchStart);
      mapContainer.removeEventListener("touchmove", handleTouchMove);
      mapContainer.removeEventListener("touchend", handleTouchEnd);
      mapContainer.removeEventListener("touchcancel", handleTouchEnd);
    };
  }, [map, onPinLocation, cancelLongTap]);

  return null;
};

const DraggableUserPin = ({
  latitude,
  longitude,
  locationSource,
  onPinDragEnd
}: {
  latitude: number;
  longitude: number;
  locationSource: LocationSource;
  onPinDragEnd: (latitude: number, longitude: number) => void;
}) => {
  const markerReference = useRef<L.Marker | null>(null);

  const handleDragEnd = useCallback(() => {
    const marker = markerReference.current;
    if (!marker) {
      return;
    }

    const position = marker.getLatLng();
    onPinDragEnd(position.lat, position.lng);
  }, [onPinDragEnd]);

  const isDraggable = locationSource !== "DEFAULT_SYDNEY";
  const popupLabel = locationSource === "DEFAULT_SYDNEY"
    ? "Sydney (default — click map or share location to change)"
    : locationSource === "GEOLOCATION"
      ? "Your location (drag to adjust)"
      : "Custom location (drag to adjust)";

  return (
    <Marker
      position={[latitude, longitude]}
      icon={userPinIcon}
      draggable={isDraggable}
      ref={markerReference}
      eventHandlers={isDraggable ? { dragend: handleDragEnd } : undefined}
    >
      <Popup>{popupLabel}</Popup>
    </Marker>
  );
};

export const MapView = memo(({
  forests,
  matchedForestIds,
  userLocation,
  locationSource,
  availableFacilities,
  avoidTolls,
  hoveredForestId,
  hoveredAreaName,
  onHoveredAreaNameChange,
  onMapPinLocation
}: {
  forests: ForestPoint[];
  matchedForestIds: Set<string>;
  userLocation: { latitude: number; longitude: number } | null;
  locationSource: LocationSource;
  availableFacilities: FacilityDefinition[];
  avoidTolls: boolean;
  hoveredForestId: string | null;
  hoveredAreaName: string | null;
  onHoveredAreaNameChange?: (hoveredAreaName: string | null) => void;
  onMapPinLocation: (latitude: number, longitude: number) => void;
}) => {
  const { mappedForests, matchedForests, unmatchedForests } = useMemo(() => {
    const nextMappedForests: ForestWithCoordinates[] = [];
    const nextMatchedForests: ForestWithCoordinates[] = [];
    const nextUnmatchedForests: ForestWithCoordinates[] = [];

    for (const forest of forests) {
      if (forest.latitude === null || forest.longitude === null) {
        continue;
      }

      const forestWithCoordinates: ForestWithCoordinates = {
        ...forest,
        latitude: forest.latitude,
        longitude: forest.longitude
      };

      nextMappedForests.push(forestWithCoordinates);

      if (matchedForestIds.has(forest.id)) {
        nextMatchedForests.push(forestWithCoordinates);
      } else {
        nextUnmatchedForests.push(forestWithCoordinates);
      }
    }

    return {
      mappedForests: nextMappedForests,
      matchedForests: nextMatchedForests,
      unmatchedForests: nextUnmatchedForests
    };
  }, [forests, matchedForestIds]);

  return (
    <MapContainer
      center={userLocation ? [userLocation.latitude, userLocation.longitude] : DEFAULT_CENTER}
      zoom={DEFAULT_ZOOM}
      scrollWheelZoom
      className="map"
      data-testid="map-container"
      data-hovered-forest-id={hoveredForestId ?? ""}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      <MapTestBridge />
      <MapPinHandler onPinLocation={onMapPinLocation} />

      {userLocation ? (
        <>
          <FitToUser latitude={userLocation.latitude} longitude={userLocation.longitude} locationSource={locationSource} />
          <DraggableUserPin
            latitude={userLocation.latitude}
            longitude={userLocation.longitude}
            locationSource={locationSource}
            onPinDragEnd={onMapPinLocation}
          />
        </>
      ) : <FitToForests forests={mappedForests} />}

      <VisibleForestMarkers
        matchedForests={matchedForests}
        unmatchedForests={unmatchedForests}
        availableFacilities={availableFacilities}
        avoidTolls={avoidTolls}
        hoveredForestId={hoveredForestId}
        hoveredAreaName={hoveredAreaName}
        onHoveredAreaNameChange={onHoveredAreaNameChange}
      />
    </MapContainer>
  );
});

MapView.displayName = "MapView";
