# Campfire Allowed Near Me

**Find the nearest eligible campfire site in NSW, Victoria or Queensland.**

🔗 **[campfire-allowed-near-me.pages.dev](https://campfire-allowed-near-me.pages.dev)**

I wanted to make a campfire on a weekend trip. Simple enough, right? Turns out NSW state forests have Solid Fuel Fire Bans (Forestry Corporation), Total Fire Bans (NSW RFS), and individual closure notices — and they all change independently. The Forestry Corporation website groups forests into vague "areas" that mean nothing if you don't already know NSW geography, and some areas span thousands of kilometres. I was juggling between the Forestry Corp site, RFS, and Google Maps just to figure out where the nearest legal campfire spot was.

So I built this app. It pulls all the data together into one map and just tells you: **here's the closest place you can legally light a campfire right now.**

## How It Works

The app scrapes official data from Forestry Corporation NSW, the NSW Rural Fire Service, and FCNSW closure notices twice a day. It combines fire ban status, closure notices, and forest facilities into a single interactive map. No account needed, no app to install — just open it in your browser.

## Using the App

### The basics

1. **Open the app** — it asks for your location (or defaults to Sydney).
2. **See your answer immediately** — the top panel shows the **closest forest where campfires are legal** and the **closest legal campfire with camping facilities**, with distance and a button to get driving directions via Google Maps.
3. **Browse the map** — red pins are forests that match your current filters, grey pins are the rest. Tap or click any pin to see details.
4. **Scroll the list** — every forest is listed with its fire ban status, closure badges, facilities, and distance from you.

### Info icons and tooltips

Look for the small **ℹ️ info icons** next to badges, filter labels, and status text — click or tap one to see a brief explanation. On desktop you can also hover over an info icon to preview the explanation. Facility icons in forest cards show a tooltip on hover or tap.

The UI is designed to be self-documenting — if you're not sure what something means, look for the info icon next to it.

### Moving your location

Drag your location pin on the map, or click/tap anywhere on it, to recalculate distances from a different starting point.

### Advanced filters

Tap **Show filters** to narrow down forests by the following criteria.

- **State or territory** — choose from regions with data in the current snapshot.
- **Fire ban status** — filter by Solid Fuel Fire Ban or Total Fire Ban state.
- **Closure status** — show only fully open forests, exclude fully closed ones, or find forests with active notices.
- **Closure tags** — filter by notice type: road/trail access, camping, events, or operations/safety.
- **Impact warnings** — find forests where notices affect camping availability or 2WD/4WD access.
- **Facilities** — tri-state toggles (must have / must not have / doesn't matter) for camping, toilets, water, picnic areas, walking tracks, and more.

### Settings

The gear icon opens settings for colour theme (light/dark/system) and toll road preferences for driving estimates.

The warning icon (when visible) shows data quality diagnostics — mostly useful for verifying data integrity rather than day-to-day use.

## Data Freshness

Forest data updates automatically twice a day (around 4–5 AM and 4–5 PM Sydney time). The header shows when the older of the two ban sources was collected. At Sydney midnight, NSW recommendations pause until fresh data arrives. Victorian declarations expire independently. The previous map and list remain available with a warning. Active tabs check for updates every 15 minutes.

Recommendations require both ban statuses to be clear and exclude fully closed forests. The camping recommendation also excludes records with a camping closure. Check partial closure notices for affected sites. The closest forest is ranked by straight-line distance. Driving estimates are shown separately when available.

## Queensland

Run `npm run generate:snapshot:states` with an existing NSW snapshot. The pipeline maps [Queensland public camping points](https://www.data.qld.gov.au/dataset/built-features-queensland-series/resource/2812f4e7-c2ea-4ca6-9c18-b6975b81aff1) to QFD councils and links reviewed QPWS rules by permanent feature ID. Active tabs refresh [QFD restrictions](https://www.fire.qld.gov.au/safety-education/using-fire-outdoors/fire-bans-and-restrictions) and [QPWS alerts](https://parks.qld.gov.au/park-alerts) every two minutes via `/api/queensland`. Always check orders, access and signs before visiting.

Queensland sites rank only for fires in provided fireplaces or rings under reviewed rules. Check access, signs and any fuel restrictions on site. If exactly one alert is missing from an otherwise readable, current index, recommendations show a warning and link to QPWS. Larger discrepancies, missing feeds, stale evidence and matching park notices still block recommendations.

Run `npm run review:qld` for source pages due within 14 days or `npm run review:qld -- --all` for the full list. Check every listed site's rules and exceptions on each page before updating its UTC timestamp in `pipeline/state-providers/qld/reviews.json`. Unverified pages keep their old dates. A positive rule expires after 30 days. See [Queensland operations](docs/architecture/decisions/0006-queensland.md).

## Victoria

The scheduled pipeline runs `npm run generate:snapshot:states` after NSW generation. Victorian campsites rank alongside NSW forests in both recommendations. The app assumes access when DataVic supplies a blank status with no other closure evidence. “No closure recorded” does not guarantee the site is open. Check the [Public Access Map](https://mapshare.vic.gov.au/webmap/publicaccess/), [CFA](https://www.cfa.vic.gov.au/warnings-restrictions/total-fire-bans-and-ratings), local signs and weather before lighting a fire. Conflicting evidence, unverified tenure, unresolved access restrictions and stale data exclude sites from suggestions.

Active tabs check `/api/victoria` every two minutes. CFA declarations expire after five minutes from retrieval, fifteen minutes from publication or at Melbourne midnight, whichever comes first. The DataVic site version expires after 36 hours independently of CFA updates. These limits are application choices.

### Local Victoria preview

With dependencies installed and an existing NSW snapshot in `web/public`, run these commands from the repository root.

```sh
npm run preview:vic
VITE_SNAPSHOT_URL="/@fs/$PWD/data/pipeline/vic-preview.json" npm run dev:web
```

The preview writes a separate, ignored snapshot. It uses [DataVic Recreation Sites](https://discover.data.vic.gov.au/dataset/recreation-sites), [public land](https://discover.data.vic.gov.au/dataset/public-land-management-plm25), [Vicmap districts](https://discover.data.vic.gov.au/dataset/vicmap-admin-country-fire-authority-cfa-total-fire-ban-district-polygon) and [CFA declarations](https://www.cfa.vic.gov.au/rss-feeds). A fireplace listing alone does not grant permission. Verified State forest tenure, fresh CFA clearance and no conflicting restrictions are required. The development server and Cloudflare Pages both provide live district checks.

Victorian data credits include the State of Victoria (DEECA and Vicmap) and Country Fire Authority. The app extracts [CFA district declarations](https://discover.data.vic.gov.au/dataset/cfa-data-feeds-for-incidents-total-fire-bans-fire-danger-ratings-and-latest-news/resource/6f75a52a-1fd2-4ac4-abf5-e7ee996b351c) and matches them to sites under the listed [CC BY 4.0 licence](https://creativecommons.org/licenses/by/4.0/). No endorsement is implied. [CFA reader terms](https://www.cfa.vic.gov.au/rss-feeds) differ from the DataVic listing. See [ADR 5](docs/architecture/decisions/0005-victoria-preview.md).

## Disclaimer

⚠️ **Not official — always verify before lighting a fire.** This app aggregates publicly available data, but conditions can change rapidly. Check with Forestry Corporation NSW and NSW RFS before heading out.

## How It's Built

This is an open-source TypeScript project — a data pipeline scrapes and geocodes all forests into a static JSON snapshot, which a Leaflet + Mantine SPA loads directly in the browser. No backend server required. Hosted on Cloudflare Pages for free.

Built almost entirely with AI: the initial version was created with **OpenAI Codex (GPT-5.3-Codex)**, then extensively refactored and polished with **Claude Opus 4.6** via GitHub Copilot agent mode in VS Code. This means extra care is recommended when verifying results — see the disclaimer above.

**Want to contribute or run it locally?** See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

Data sourced from [Forestry Corporation of NSW](https://www.forestrycorporation.com.au/) and [NSW Rural Fire Service](https://www.rfs.nsw.gov.au/).
