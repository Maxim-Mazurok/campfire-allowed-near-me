import { fetchStaticSnapshot } from "./static-snapshot";

export type UserLocation = {
  latitude: number;
  longitude: number;
};

export const buildForestsQueryKey = () =>
  ["forests"] as const;

export type ForestsQueryKey = ReturnType<typeof buildForestsQueryKey>;

// This single app-wide request should survive Strict Mode's temporary unsubscribe.
// Reading the query signal would abort the preloaded response and fetch it again.
export const forestsQueryFn = () => fetchStaticSnapshot();

export const toLoadErrorMessage = (error: unknown): string | null => {
  if (!error) {
    return null;
  }

  return error instanceof Error ? error.message : "Unknown load error";
};
