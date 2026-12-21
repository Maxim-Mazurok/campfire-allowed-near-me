# Victoria and Queensland source review

> Historical research. [ADR 6](../architecture/decisions/0006-queensland.md) supersedes the Queensland recommendations below. The production provider reads both QFD declaration layers directly.

Checked 21 December 2026. Counts describe one retrieval and must never be used as current fire advice.

See the [Victoria production review](10-victoria-production-readiness.md) for closure evidence, feed licensing and draft agency enquiries.

**Pilot Victoria first.** Start with published State forest campsites. Queensland can follow as a directory while official declaration coverage is established. Keep each state independently switchable for map display and recommendations.

## What already exists

The scheduled workflow runs the NSW generator. The separate `npm run generate:snapshot:multi-state` command runs all seven additional providers. Avoid enabling that command wholesale. Reuse the [provider registry](../../pipeline/state-providers/assemble-multi-state.ts) with an explicit allowlist and preserve NSW's Forestry Corporation solid fuel rules, RFS checks and FCNSW geometry.

The [recommendation selector](../../web/src/lib/static-snapshot.ts) checks two NSW ban fields and closure status. It ignores the site's campfire permission. The [Queensland provider](../../pipeline/state-providers/qld/forest-provider.ts) fills both fields from the same rating and sets closure status to NONE. A campground explicitly forbidding campfires can therefore pass the selector on a Moderate day. Fix this before publishing multi-state recommendations.

## Victoria

### Replace the broken site lookup

The [current ArcGIS layer](https://services6.arcgis.com/GB33F62SbDxJjwEL/arcgis/rest/services/Campsites_and_Picnic_Grounds/FeatureServer/2?f=json) and a count query returned ArcGIS error 400, Invalid URL. Check response bodies for service errors even on successful HTTP requests.

Use [DataVic Recreation Sites](https://discover.data.vic.gov.au/dataset/recreation-sites) (CC BY 4.0). This [tested GeoJSON request](https://opendata.maps.vic.gov.au/geoserver/wfs?service=WFS&version=2.0.0&request=GetFeature&typeNames=open-data-platform:recweb_site&outputFormat=application/json&srsName=EPSG:4326&count=1000) returned 532 records. Filtering locally on both `published === "Y"` and `camping === "Y"` yielded 359 distinct serial numbers.

- Key by state, source and `serial_no`. Read geometry as longitude then latitude. Compare retrieved count with `numberMatched` and page if needed.
- 43 had `clos_stat = FULL CLOSURE`. The [existing mapper](../../pipeline/state-providers/vic/forest-provider.ts) reduces every populated status to NOTICE. Map full closures to CLOSED, retain `clos_desc`, `clos_reas`, `clos_start` and `clos_open`, and flag contradictory dates. The other 316 had null status. Verify what null means and closure update frequency before treating them as open.
- Apply [Victoria's State forest rules](https://www.vic.gov.au/campfires-stoves-and-bbqs/) only on verified State forest land. Forest reserves require manager-provided fireplaces. Use [PLM25](https://discover.data.vic.gov.au/dataset/public-land-management-plm25) for tenure checks, especially near boundaries. Keep parks and ambiguous points out of the pilot. BBQ attributes alone cannot establish permission.

### Match the official ban geography and date

Use [Vicmap CFA Total Fire Ban Districts](https://discover.data.vic.gov.au/dataset/vicmap-admin-country-fire-authority-cfa-total-fire-ban-district-polygon) in place of BOM weather polygons. The same WFS request with layer `open-data-platform:cfa_tfb_district` returned nine districts. Join by point containment and case-normalised `tfb_district`. Cache geometry separately from declarations. Reject missing or multiple matches.

The [existing parser](../../pipeline/state-providers/vic/fire-ban-provider.ts) returned UNKNOWN for all nine districts against the [live CFA forecast](https://www.cfa.vic.gov.au/cfa/rssfeed/tfbfdrforecast_rss.xml). It flattens HTML before splitting on line breaks. Select the item dated today in Australia/Melbourne, preserve paragraph and break boundaries, parse explicit district answers separately from ratings and reject missing, duplicate or conflicting rows.

**Resolve reuse terms before publishing.** [DataVic](https://discover.data.vic.gov.au/en_AU/dataset/cfa-data-feeds-for-incidents-total-fire-bans-fire-danger-ratings-and-latest-news) lists CC BY 4.0, while [CFA's terms](https://www.cfa.vic.gov.au/rss-feeds) restrict reader RSS reuse and refer developers to Emergency Management Victoria. Confirm the authorised developer feed, attribution and refresh terms with EMV. CFA advises checking the website when readers cannot refresh at least every five minutes. Twice-daily snapshots alone are a poor fit for live declarations.

## Queensland

Three independent checks must agree before recommending a site.

1. **Standing permission.** Keep the [QPWS campground directory](https://parks.qld.gov.au/parks/campgrounds-a-z) and individual pages as candidates. Confirm the existing scraper's coordinates and campfire metadata against visible rules, including seasonal restrictions and designated fire rings. Unknown or contradictory permission excludes the site.
2. **Public declarations.** Replace the [rating conversion](../../pipeline/state-providers/qld/fire-ban-provider.ts) with [Queensland Fire Department declarations](https://www.fire.qld.gov.au/safety-education/using-fire-outdoors/fire-bans-and-restrictions). Local bans can cover part of a council area and can change duration. A state of fire emergency can cover part or all of Queensland until cancelled. Join [LGA boundaries](https://www.data.qld.gov.au/dataset/local-government-area-boundaries-queensland) to identify candidate notices, then check actual scope, times and cancellations. The [Brisbane council page](https://www.fire.qld.gov.au/fire-bans/brisbane-city-council) directs readers back to the central checker. Its existence says nothing about current status.
3. **Park prohibitions and closures.** [QPWS rules](https://parks.qld.gov.au/camping/fires) explicitly allow independent park prohibitions even without a QFD ban. Reconcile [current park alerts](https://parks.qld.gov.au/park-alerts) by park, affected campground, notice ID and dates. Use linked RSS feeds for changes only after checking coverage against the full list. Preserve open-ended prohibitions until confirmed cancelled. Escalate uncertain partial matches for review.

Direct requests returned challenge pages for the QFD checker and QPWS directory, and HTTP 403 for the linked RSS catalogue. The alerts index was readable. I could not verify a complete public QFD declaration API. Request a supported feed or export with coverage, effective times, cancellation semantics and reuse terms. Until then, link to the official checker and omit Queensland from automatic recommendations. A challenge page or empty scrape must never clear a ban.

## Reusable rollout checks

- Add a shared state-specific eligibility result with reasons, source URLs, retrieval times and validity windows. Distinguish prohibited, closed, unknown and eligible. Preserve explicit restrictions even if other data is missing. Treat danger ratings as context only.
- Refresh slow-changing site and boundary data separately from time-sensitive bans and closures. Expire at the earliest applicable source deadline, including local date rollover for daily forecasts. Use Australia/Brisbane for Queensland. Keep stale points visible with warnings and exclude them from ranking without affecting fresh states.
- Test captured responses for mixed district answers, tomorrow-first forecasts, full closures, boundary points, site-level refusal with clear weather, partial council bans, QPWS-only prohibitions, cancellations, blocked fetches and Melbourne daylight saving. Verify NSW rankings and markers survive a failed state import.
- Run a private comparison against official pages across clear days and actual restrictions. Track unmatched points, stale inputs, closure counts and false permissions. Resolve every false permission before enabling recommendations. Recheck applicable terms and record attribution for each published dataset.
