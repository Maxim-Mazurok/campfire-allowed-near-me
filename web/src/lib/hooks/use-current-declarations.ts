import { type QldFeed, retainParkAlerts, qldExpiry, refreshQueensland, ruleExpiry, validQldFeed } from "../../../../shared/queensland.js";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { parseVictoriaFeed, siteExpiry, withDeclaration } from "../../../../shared/victoria.js";
import { useEffect, useMemo, useReducer } from "react";
import type { ForestPoint } from "../../../../shared/contracts.js";
import { currentDeclaration } from "../../../../shared/campfire-eligibility.js";

// Keep map points when a regional declaration expires between snapshot refreshes.
export function useCurrentDeclarations(points: ForestPoint[]) {
  const { data, isError } = useQuery({
    queryKey: ["victoria-declarations"],
    enabled: points.some(p => p.state === "VIC"),
    refetchInterval: 2 * 60_000,
    refetchOnWindowFocus: "always",
    retry: false,
    queryFn: async () => {
      const response = await fetch("/api/victoria", { cache: "no-store", signal: AbortSignal.timeout(15_000) });
      if (!response.ok) throw new Error("CFA unavailable");
      const feed = parseVictoriaFeed(await response.json());
      if (!feed) throw new Error("Invalid CFA response");
      return feed;
    }
  });
  const client = useQueryClient();
  const qld = useQuery({
    queryKey: ["queensland-restrictions"],
    enabled: points.some(p => p.state === "QLD"),
    refetchInterval: 2 * 60_000,
    refetchOnWindowFocus: "always",
    retry: false,
    queryFn: async () => {
      const response = await fetch("/api/queensland", { cache: "no-store", signal: AbortSignal.timeout(15_000) });
      if (!response.ok) throw new Error("Queensland restrictions unavailable");
      const feed: unknown = await response.json();
      if (!validQldFeed(feed)) throw new Error("Invalid Queensland response");
      return retainParkAlerts(feed, client.getQueryData<QldFeed>(["queensland-restrictions"]));
    }
  });
  const [revision, refresh] = useReducer(value => value + 1, 0);
  const { forests, deadline } = useMemo(() => {
    let deadline = Infinity;
    const now = Date.now();
    const feed = !qld.isError && validQldFeed(qld.data, now) ? qld.data : null;
    const forests = points.map(original => {
      let point = original;
      if (!point.state || point.state === "NSW") return point;
      if (point.state === "QLD" && point.queensland) {
        const info = point.queensland;
        point = refreshQueensland(point, feed, now);
        for (const expiry of [qldExpiry(point), ruleExpiry(info.site), Date.parse(info.collectedAt) + 36 * 3600_000]) {
          if (expiry > now) deadline = Math.min(deadline, expiry);
        }
        return point;
      }
      if (point.state === "VIC" && point.victoria) {
        if (data) point = withDeclaration(point, data);
        if (isError) point = { ...point, totalFireBanStatus: "UNKNOWN", totalFireBanStatusText: "CFA unavailable" };
        const siteDeadline = siteExpiry(point);
        if (siteDeadline > now) deadline = Math.min(deadline, siteDeadline);
        else point = { ...point, areas: point.areas.map(area => area.banStatus === "BANNED" ? area :
          { ...area, banStatus: "UNKNOWN", banStatusText: "Site information out of date" }) };
      }
      const expires = Date.parse(point.victoria?.validUntil ?? "");
      if (expires > now) deadline = Math.min(deadline, expires);
      const totalFireBanStatus = currentDeclaration(point, now);
      if (point.state === "VIC" && totalFireBanStatus === point.totalFireBanStatus && point.victoria) return point;
      return {
        ...point, totalFireBanStatus, totalFireBanStatusText: "Current declaration unverified",
        areas: point.state === "VIC" && point.victoria ? point.areas : point.areas.map(area => ({
          ...area, banStatus: "UNKNOWN" as const, banStatusText: "Local restrictions unverified"
        }))
      };
    });
    return { forests, deadline };
  }, [points, revision, data, isError, qld.data, qld.isError]);

  useEffect(() => {
    if (!Number.isFinite(deadline)) return;
    const timer = window.setTimeout(refresh, Math.min(2_147_483_647, Math.max(0, deadline - Date.now())));
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [deadline, revision]);

  return forests;
}
