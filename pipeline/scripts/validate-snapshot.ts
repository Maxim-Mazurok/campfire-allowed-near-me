import type { PersistedSnapshot } from "../../shared/contracts.js";
import { getForestBanStatus } from "../../shared/forest-helpers.js";

export const validateSnapshot = (snapshot: PersistedSnapshot): string[] => {
  const errors: string[] = [];

  if (!snapshot.forests.length) {
    errors.push("Snapshot contains zero forests.");
  }

  const forestsWithCoordinates = snapshot.forests.filter(
    (forest) => forest.latitude !== null && forest.longitude !== null
  );
  if (forestsWithCoordinates.length < 10) {
    errors.push(
      `Only ${forestsWithCoordinates.length} forests have coordinates (expected at least 10).`
    );
  }

  const forestsWithBanStatus = snapshot.forests.filter(
    (forest) => getForestBanStatus(forest.areas) !== "UNKNOWN"
  );
  if (forestsWithBanStatus.length < 10) {
    errors.push(
      `Only ${forestsWithBanStatus.length} forests have known ban status (expected at least 10).`
    );
  }

  if (!snapshot.availableFacilities.length) {
    errors.push("Snapshot has no facility definitions.");
  }

  return errors;
};
