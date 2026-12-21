import { TZDate } from "@date-fns/tz";
import type { PersistedSnapshot } from "./contracts.js";

// A replay or a slow pipeline run must not renew the age of either ban source.
export const snapshotTime = (forestry: string, ratings: string, now = Date.now()) => {
  const dates = [Date.parse(forestry), Date.parse(ratings)];
  if (dates.some(date => !Number.isFinite(date) || date > now)) {
    throw new Error("Invalid fire ban collection time");
  }
  const fetchedAt = new Date(Math.min(...dates)).toISOString();
  return { fetchedAt, stale: snapshotExpiresAt({ fetchedAt, stale: false }, now) <= now };
};

type SnapshotTime = Pick<PersistedSnapshot, "fetchedAt" | "stale">;

// RFS tobanToday expires on the next Sydney calendar day, including DST changes.
export const snapshotExpiresAt = (snapshot: SnapshotTime, now = Date.now()) => {
  const fetched = Date.parse(snapshot.fetchedAt);
  if (snapshot.stale || !Number.isFinite(fetched) || fetched > now) return 0;
  return new TZDate(fetched, "Australia/Sydney").setHours(24, 0, 0, 0);
};
