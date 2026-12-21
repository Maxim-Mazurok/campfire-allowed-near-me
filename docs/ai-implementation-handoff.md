# AI Implementation Handoff Guide

Last updated: 2026-12-21

This guide is optimized for AI coding agents making iterative changes safely.

## Repository intent

Primary user value:
- Find closest NSW forest where campfires are legal now.

Hard policy constraints:
- Keep Forestry NSW `Solid Fuel Fire Ban` as legality source of truth.
- Do not use firewood collection status for legality logic.
- Prefer FCNSW ArcGIS dedicated-state-forest geometry for forest lookup/boundaries; use Google/Nominatim only as fallback for unresolved names.

## State eligibility and Victoria

- Keep recommendation decisions in `shared/campfire-eligibility.ts`. Missing state means NSW. States without verified eligibility rules stay browse-only.
- Use `npm run preview:vic` to refresh the isolated NSW + Victoria preview. The provider batches nearby points into PLM25 spatial queries to limit transfer and checks polygon boundaries locally. It uses DataVic coordinates directly and leaves the NSW coordinate cache alone.
- The Pages Function serves district declarations at `/api/victoria` every two minutes on active clients. The app expires CFA evidence at the earliest of Melbourne midnight, five minutes after retrieval and 15 minutes after publication. These are conservative application limits. Stale forecasts and ambiguous tenure cannot qualify. Treat a blank closure status as presumed access only when there are no conflicting fields, notices or access cautions. Keep the disclosure on both the site and nearest result. Test mixed-state ranking and CFA changes with npm test. The daily site version expires after 36 hours. The production workflow merges Victoria and Queensland independently after NSW with `npm run generate:snapshot:states`. Validate changes with the live preview and check provider warnings.
- Validate using the live preview, `npm test` (includes type checking) and `./docs/architecture/validate.sh`. See [ADR 5](architecture/decisions/0005-victoria-preview.md).

The map separates viewport culling in `VisibleForestMarkers` from individual marker rendering in `ForestMarker`. Open popups use the latest record by ID without remounting when declarations refresh. Load the Victorian credits dialog through `DeferredPanel` to keep modal code out of the initial bundle. Check with `npm run build` and the popup and refresh cases in `npm test`.

## Ongoing engineering guidance

These are continuous standards (not a one-time phase plan):
- Keep shared contracts in `shared/` and consume them from both API and web.
- Keep UI/business/networking concerns separated into focused modules and hooks.
- Preserve map/list UX while iterating on performance (no regressions that hide markers or details).
- Prefer behavior-preserving refactors before adding new feature complexity.
- Bias toward small, testable changes that can be validated quickly.

### Initial load and bundle checks

- Keep the map eager. Vite emits Leaflet as a separate, preloaded file so app-only changes can reuse the cached map library. The advanced filters, settings and warnings download on first use. Keep optional panels inside `DeferredPanel` so a missing chunk cannot take down the map.
- Keep the HTML fetch preload and the query on the same `VITE_SNAPSHOT_URL`. Let the shared request finish across temporary observer unmounts. The query still refreshes every 15 minutes. The virtual list renders four extra rows on each side to limit startup work.
- When adding Mantine components, include their styles and any underlying controls in `web/src/mantine.css` in Mantine cascade order. Keep app overrides after Mantine and Leaflet.
- Verify with `npm run typecheck`, `npm test` and `npm run build`. Check the production network trace for a single snapshot request and no optional panels before interaction. Include both entry and Leaflet when comparing startup sizes.
- Relative to `ae812a5`, initial JavaScript and CSS dropped from 255 to 214 kB gzipped. Median time to the first registered marker handler fell from 1,550 to 1,335 ms across five alternating cold loads per build in local Chromium. The comparison used the same 516 forests, gzip, 4× CPU slowdown, 100 ms latency and 500 kB/s downloads. External map tiles were blocked and routes stubbed. This measures app startup independently of those services.

### Current implementation snapshot
- Shared API and websocket contracts are now consumed from `shared/` by both API and web.
- `useForestPreferences` manages saved filters and location. `useForestResults` selects candidates once by direct distance within loaded, selected states. It prioritises those IDs for routing and attaches estimates without reranking. Unrouted forests keep null driving metrics.
- Preserve the original collection dates when replaying archives. Re-run both `parse-forestry` and `parse-total-fire-ban` to upgrade old checkpoints before assembly. The older ban timestamp determines expiry at Sydney midnight. The client rechecks on visibility changes and polls for a new snapshot every 15 minutes without unmounting the map.
- Optional multi-state assembly keeps the NSW baseline and replaces other providers’ records and warnings on each run. Scheduled generation remains NSW only.
- Verify with `npm run typecheck` and `npm test`. Browser coverage includes midnight expiry and recovery, selected-state route priority and marker availability.
- Reconnecting websocket callback handling is stabilized with ref-based callback wiring.
- Map/list rendering path now includes memoized `MapView` and `ForestListPanel` plus a memoized `ForestListItem` row.
- `MapView` now uses `preferCanvas` and single-pass matched/unmatched marker partitioning to reduce marker overhead.
- `ForestListPanel` now uses threshold-based virtualization via `@tanstack/react-virtual` for larger result sets while preserving the existing rendering path for smaller lists.
- `MapView` now culls rendered markers to the current padded viewport bounds, reducing marker work during pan/zoom on larger datasets.
- `MapView` now applies zoom-aware unmatched marker budgets at lower zoom levels, prioritizing closest-to-center unmatched forests to reduce dense marker rendering load.
- Map marker budgeting and closest-selection logic is now extracted into `web/src/lib/map-marker-rendering.ts` with unit coverage for zoom tiers and nearest-selection behavior.
- `MapView` now renders both matched and unmatched markers through a shared memoized marker component with stable path option objects to reduce marker subtree churn.
- `VisibleForestMarkers` now computes visible matched markers and rendered unmatched markers in one memoized pass to reduce per-update array churn.
- `VisibleForestMarkers` now deduplicates viewport event updates via a signature check, reducing redundant recomputation after move/zoom/resize events.
- `MapView` now derives mapped forests and matched/unmatched partitions in a single pass through source forests.
- `ForestListPanel` now isolates virtualization into `VirtualizedForestList`, so `useVirtualizer` only runs when list size crosses the virtualization threshold.
- `ForestListPanel` now skips clone/sort work when 0–1 forests are present.
- `MapView` now uses a single selected-marker popup layer rather than embedding popups on every marker, reducing dense-marker detail rendering overhead while preserving click-to-view details.
- High-impact map/list performance baseline is complete; future work can focus on optional scalability features (for example marker clustering) as dataset size grows.
- Driving routes are fetched via `useDrivingRoutes` hook and merged into forest data; routing API errors are displayed gracefully as warnings rather than blocking the map.
- `WarningsDialog` accordion now includes a dedicated "Runtime Errors" section (separate from "General") for routing API errors and similar runtime failures.
- `ForestListPanel` sort dropdown includes both direct-distance and driving-distance/time options; driving options are disabled when routes are unavailable. The `useSortFallback` hook auto-switches to direct distance sort when a driving-based sort option is active but routes become unavailable.
- `LocationStatusPanels` shows dual nearest-spot cards: nearest legal campfire overall and nearest with camping facilities, each with distance tooltip showing driving vs straight-line awareness.
- Filter preset buttons (fire and camping) use outlined Mantine variant with semantic colors (orange.9 for fire, teal.9 for camping).

### Forest geometry source preference (implemented 2026-02-27)

FCNSW ArcGIS dedicated-state-forest geometry is the primary source for forest location and extent.

**Implementation:** `ForestGeocoder.lookupFcnswArcgis()` queries the Feature Server first for every forest:
- Query FCNSW FeatureServer by `SFName` (fuzzy `LIKE` match) and request geometry (`returnGeometry=true`, `outSR=4326`).
- Compute polygon centroid from exterior ring for point-based operations.
- Display name includes `SFName` and `SFNo` (e.g. "BELANGLO State Forest (SF123)").
- When multiple features match, prefer exact `SFName` match; otherwise report ambiguity and fall through.
- Both fire-ban name and directory-name variants are tried against FCNSW before falling back.
- Use fallback geocoding (Google, then Nominatim) only when FCNSW matching is unresolved.
- Provider is tracked as `FCNSW_ARCGIS` in diagnostics and cache.

### Area names are NOT used for geocoding (decision 2026-02-24)

Visual inspection of Forestry Corporation "areas" (e.g. "Cypress pine forests", "State forests around Bombala") revealed they are organizational categories rather than reliable geographic regions. Some areas span enormous distances (Melbourne to Brisbane). Using area names as geocoding queries introduced noise: street-address false positives (e.g. "Cypress Pine Ln"), implausible centroids, and unreliable area-only fallbacks.

**Decision:** Area names are intentionally excluded from all geocoding logic:
- `geocodeForest()` no longer includes area name in any query candidate.
- `geocodeArea()` method removed entirely.
- Area centroid fallback removed from `LiveForestDataService`.
- The `_areaName` parameter is still accepted by `geocodeForest()` for call-site compatibility but is ignored.

Area names remain available for UI purposes (area subtitle display, area-based map highlighting on hover).

### Map marker pane z-index stack

`MapView` uses Leaflet `<Pane>` components to control marker layering. The z-index ordering ensures that interactive states always render above static states:

| Pane name | z-index | Purpose |
|---|---|---|
| `unmatched-forests` | 610 | Grey markers for forests not matching filters |
| `matched-forests` | 660 | Green markers for forests matching filters |
| `area-highlighted-forests` | 700 | Orange markers for forests in the hovered area |
| `hovered-forest` | 750 | Purple marker for the individually hovered forest |
| `selected-forest-popup` | 900 | Popup card for the clicked/selected forest |

The `ForestMarker` component assigns each marker to the highest-priority pane it qualifies for: hovered > area-highlighted > matched > unmatched. This ensures a hovered forest is always visible above area-highlighted siblings, and all interactive states render above the default matched/unmatched layers.

### Production scraping (validated 2026-02-24)

Scraping all 5 data sources from GitHub Actions is validated. See [docs/scraping-findings.md](scraping-findings.md) for full details.

- **Forestry Corp pages** (fire bans + forests directory): `playwright-extra` + `puppeteer-extra-plugin-stealth` + Decodo AU residential proxy + headed mode (`xvfb-run`). Shared `BrowserContext` required for same-domain pages.
- **Forest closures** (fcnsw.net): `fetch()` through Decodo AU proxy via `undici.ProxyAgent`. No browser needed.
- **RFS endpoints** (fire danger): Plain `fetch()`, no proxy needed.
- **Proxy service**: Decodo (Smartproxy), `au.decodo.com:30000`, $3.50/GB Pay-As-You-Go. GitHub Secrets: `DECODO_PROXY_USERNAME`, `DECODO_PROXY_PASSWORD`.
- **Cost**: ~$3.65/year at 2x/day schedule (~1.55 MB/run for proxy targets).

## Future AI operating mode

When continuing work in this repository:
- Treat this document as living guidance; update it whenever architecture or runtime behavior meaningfully changes.
- Avoid reopening completed “phase” checklists; add forward-looking guidance instead.
- Keep changes congruent with `AGENTS.md` and `.github/copilot-instructions.md`.
- For performance work, include both implementation and verification notes (what changed + how validated).
- If introducing new optimization knobs, document defaults and trade-offs.

## Change safety checklist for AI agents

Before coding:
- Identify affected behavior and tests.
- Confirm no conflict with policy constraints.

During coding:
- Keep PR scope focused.
- Prefer pure functions and explicit types.
- Avoid introducing broad abstractions unless used immediately.

After coding:
- Run `npm run typecheck`.
- Run relevant test suites first, then `npm test` when scope is broad.
- Update docs in `docs/` if architecture or behavior changed.

## Definition of done for each PR

- Behavior documented and test-covered.
- No duplicated contracts introduced.
- File/module boundaries improved or preserved.
- No accidental policy logic drift.

## Open technical questions to resolve early

1. Which fields define canonical forest identity across all future sources?
2. How should conflicting source signals be prioritized and surfaced?
3. What is acceptable latency budget for first meaningful response?
4. Which LLM enrichments are worth running synchronously vs asynchronously?

## Queensland

Keep QFD council geometry in the pipeline. Bounding boxes limit detailed polygon checks. The browser refreshes small declaration and QPWS notice records together via `/api/queensland` every two minutes. Verify source counts and production responses after changing the parser. A one-alert shortfall displays a warning. Preserve previously known alerts until a complete refresh. Use `npm run review:qld` to group due rules by source URL. The site rule review process and expiry are documented in [ADR 6](architecture/decisions/0006-queensland.md). Validate with `npm test` including typecheck and the independent alert refresh browser test, then run the production build.
