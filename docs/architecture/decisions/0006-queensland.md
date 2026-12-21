# 6. Check Queensland fire declarations and park restrictions independently

Date: 2026-12-21

## Status

Accepted

## Context

QFD can declare a ban or emergency affecting part of a council. QPWS also sets [standing rules](https://parks.qld.gov.au/camping/fires) and separate prohibitions. A fire danger rating or barbecue icon cannot establish permission. Direct access to individual QPWS pages is unreliable.

## Decision

Filter State of Queensland [QSpatial tourist points](https://www.data.qld.gov.au/dataset/built-features-queensland-series/resource/2812f4e7-c2ea-4ca6-9c18-b6975b81aff1) under CC BY 4.0 for public camping grounds. Match a single interior council polygon from the [QFD public map](https://www.arcgis.com/home/item.html?id=d829169f8b4247caa7539db1060e863c). Apply both local fire bans and states of emergency. Treat a council restriction as grounds to exclude the site even if the exact boundary is unclear. Check the [official declaration](https://www.fire.qld.gov.au/safety-education/using-fire-outdoors/fire-bans-and-restrictions) for scope and exemptions. Credit QFD and QPWS separately. QSpatial licensing does not establish the terms of the other feeds.

Keep standing campground rules in `pipeline/state-providers/qld/rules.ts` until manually changed. Verify the permanent ID, location, linked conditions and exceptions when editing. Dates in `reviews.json` document past checks and never expire. Permanent changes can go undetected until the next manual update. Unmatched sites remain browsable. Location snapshots expire after 36 hours.

Read the [QPWS alert index](https://parks.qld.gov.au/park-alerts) by notice ID and affected parks. Keep source validity text. A notice may affect only a track or some dates, so exclude suggestions without claiming a whole park closure. If exactly one notice is missing from an otherwise valid, nonempty index, retain known notices and warn on site cards and recommendations. Suppress Queensland suggestions for other discrepancies, malformed pages, unavailable alerts or stale feeds. Only fresh, reviewed campsites with an explicit provided fireplace or fire ring rule, clear QFD evidence and no matching alerts enter the ranking. Disclose the fire ring and access conditions in the nearest result.

## Consequences

The scheduled job downloads the detailed geometry once per run. The Pages Function caches upstream successes for 90 seconds. Active tabs check every two minutes and discard live evidence after five minutes. Retrieval time measures our last check. Upstream publication may lag. Failed checks leave map points visible. The verification intervals are application choices.
