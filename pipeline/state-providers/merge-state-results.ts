import type { PersistedSnapshot } from "../../shared/contracts.js";
import type { StateProviderResult } from "./state-provider.js";

export const mergeStateResults = (
  baseline: PersistedSnapshot,
  results: StateProviderResult[]
): PersistedSnapshot => {
  // The output is also the next input. Keep only NSW so failed or removed
  // providers cannot silently carry yesterday's records into a new run.
  const nsw = baseline.forests
    .filter(point => !point.state || point.state === "NSW")
    .map(point => ({ ...point, state: "NSW" as const }));
  const previous = new Set(baseline.providerWarnings);
  const warnings = baseline.warnings.filter(message => !previous.has(message));
  const providerWarnings = [...new Set(results.flatMap(result => result.warnings))]
    .filter(message => !warnings.includes(message));
  return {
    ...baseline,
    forests: [...nsw, ...results.flatMap(result => result.points)],
    warnings: [...warnings, ...providerWarnings],
    providerWarnings
  };
};
