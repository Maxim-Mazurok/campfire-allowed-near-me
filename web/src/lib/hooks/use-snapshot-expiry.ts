import { useEffect, useReducer } from "react";
import type { ForestApiResponse } from "../api";
import { snapshotExpiresAt } from "../../../../shared/snapshot-time.js";

export const useSnapshotExpiry = (snapshot: ForestApiResponse | null) => {
  const [, refresh] = useReducer(value => value + 1, 0);
  const expiry = snapshot ? snapshotExpiresAt(snapshot) : 0;
  const expired = expiry <= Date.now();

  useEffect(() => {
    if (expired) return;
    const timer = window.setTimeout(refresh, Math.max(0, expiry - Date.now()));
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [expiry, expired]);

  return expired;
};
