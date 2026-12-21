import { load } from "cheerio/slim";
import { parkAlertsUrl, type ParkAlert } from "../../../shared/queensland.js";

export function parseParkAlerts(html: string) {
  const $ = load(html);
  const count = /There (?:are|is) (\d+) current park alerts?/i.exec($("p").text());
  const byId = new Map<string, ParkAlert>();
  let malformed = false;
  // The page repeats notices under region, park and category. Union the
  // affected park names and retain the official validity text and detail URL.
  $("dl.calendar > dd").each((_, el) => {
    const link = $(el).find("h4 a");
    const id = /^https:\/\/parks\.qld\.gov\.au\/park-alerts\/(\d+)$/.exec(link.attr("href") ?? "")?.[1];
    const title = link.text().trim();
    const dates = $(el).find("dl > dd").first().text().trim();
    const parks = $(el).find("ul.parks > li").map((_, li) => $(li).text().trim()).get();
    const heading = $(el).parent().prev("h3").text().trim();
    if (heading) parks.push(heading);
    if (!id || !title || !dates || !parks.length) {
      malformed = true;
      return;
    }
    const previous = byId.get(id);
    if (previous && (previous.title !== title || previous.dates !== dates)) malformed = true;
    byId.set(id, { id, title, dates, parks: [...new Set([...(previous?.parks ?? []), ...parks])] });
  });
  const missing = count && !malformed ? Number(count[1]) - byId.size : null;
  return {
    alerts: [...byId.values()],
    complete: missing === 0,
    oneAlertMissing: missing === 1 && byId.size > 0
  };
}

export async function fetchParkAlerts(request: typeof fetch) {
  const response = await request(parkAlertsUrl, { signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error("QPWS HTTP " + response.status);
  const result = parseParkAlerts(await response.text());
  const age = Number(response.headers.get("age") ?? 0);
  if (!Number.isFinite(age) || age < 0 || age > 1800) {
    result.complete = false;
    result.oneAlertMissing = false;
  }
  return result;
}
