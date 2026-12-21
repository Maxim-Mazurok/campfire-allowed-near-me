import { expect, test, type Page } from "@playwright/test";

export const clickForestMarker = async ({
  page,
  forestId
}: {
  page: Page;
  forestId: string;
}) => {
  await expect
    .poll(async () => page.evaluate((forestIdentifier) => {
      const pageWindow = window as Window & {
        campfireMarkerSelectionHandlers?: Record<string, () => void>;
      };
      return Boolean(pageWindow.campfireMarkerSelectionHandlers?.[forestIdentifier]);
    }, forestId))
    .toBe(true);

  const markerWasClicked = await page.evaluate((forestIdentifier) => {
    const pageWindow = window as Window & {
      campfireMarkerSelectionHandlers?: Record<string, () => void>;
    };
    const markerSelectionHandler = pageWindow.campfireMarkerSelectionHandlers?.[forestIdentifier];

    if (!markerSelectionHandler) {
      return false;
    }

    markerSelectionHandler();
    return true;
  }, forestId);

  expect(markerWasClicked).toBe(true);
};

export const readMapCenter = async ({
  page
}: {
  page: Page;
}) => {
  const mapCenter = await page.evaluate(() => {
    const pageWindow = window as Window & {
      campfireLeafletMap?: {
        getCenter: () => { lat: number; lng: number };
      };
    };

    const map = pageWindow.campfireLeafletMap;
    if (!map) {
      throw new Error("Leaflet map bridge is unavailable");
    }

    const center = map.getCenter();
    return {
      latitude: center.lat,
      longitude: center.lng
    };
  });

  return mapCenter;
};

export const readPopupLifecycle = async ({
  page
}: {
  page: Page;
}) => {
  const popupLifecycle = await page.evaluate(() => {
    const pageWindow = window as Window & {
      campfireForestPopupLifecycle?: {
        mountCount: number;
        unmountCount: number;
      };
    };

    return pageWindow.campfireForestPopupLifecycle ?? {
      mountCount: 0,
      unmountCount: 0
    };
  });

  return popupLifecycle;
};

export const panMap = async ({
  page,
  offsetX,
  offsetY
}: {
  page: Page;
  offsetX: number;
  offsetY: number;
}) => {
  const mapContainer = page.locator(".leaflet-container").first();
  await expect(mapContainer).toBeVisible();
  const mapContainerBounds = await mapContainer.boundingBox();
  if (!mapContainerBounds) {
    throw new Error("Map container bounds are unavailable");
  }

  // Start on the map surface, away from the popup over its centre.
  const dragStartX = mapContainerBounds.x + mapContainerBounds.width * 0.16;
  const dragStartY = mapContainerBounds.y + mapContainerBounds.height / 2;

  await page.mouse.move(dragStartX, dragStartY);
  await page.mouse.down();
  await page.mouse.move(dragStartX + offsetX, dragStartY + offsetY, { steps: 20 });
  await page.mouse.up();
};

export const clearStoredPreferences = async ({
  page
}: {
  page: Page;
}) => {
  await page.context().clearPermissions();
  await page.addInitScript(() => {
    window.localStorage.clear();
  });
};
