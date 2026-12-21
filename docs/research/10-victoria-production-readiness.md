# Victoria production readiness

The [production decision](../architecture/decisions/0005-victoria-preview.md) supersedes the release recommendations below.

Reviewed 21 December 2026 against the [Victoria preview](../architecture/decisions/0005-victoria-preview.md). Keep automatic recommendations off for the current sample. A directory of locations with links to official checks can ship separately from live CFA data, subject to the spatial datasets’ attribution requirements.

## What a blank closure status establishes

The [DataVic Recreation Sites catalogue](https://discover.data.vic.gov.au/dataset/recreation-sites) describes a daily inventory. The [DEECA data dictionary](https://metashare.maps.vic.gov.au/geonetwork/srv/api/records/b17d4d92-461f-500b-b023-1340f811681b/formatters/sdm-html?root=div-sdm) marks CLOS_STAT as optional with no definition for null. The [FFMVic recreation sites layer](https://emap.ffm.vic.gov.au/arcgis/rest/services/land_class_use_culture/MapServer/23?f=pjson) supplies no coded domain for it. Neither establishes that a missing value means the manager has confirmed access.

Recheck the [WFS response](https://opendata.maps.vic.gov.au/geoserver/wfs?service=WFS&version=2.0.0&request=GetFeature&typeNames=open-data-platform:recweb_site&outputFormat=application/json&srsName=EPSG:4326&count=1000) by filtering published and camping to Y, trimming whitespace and grouping by clos_stat. Check clos_reas, clos_desc, clos_start and clos_open separately. Page through numberMatched if necessary.

| Observation | Sites |
| --- | ---: |
| Published camping records | 359 |
| FULL CLOSURE | 43 |
| Blank status, other four closure fields blank | 315 |
| Blank status, FIRE reason still present | 1 |
| Explicit OPEN | 0 |

Dogs Grave (serial 10265) had the FIRE reason. That could be residual data. It does not prove a current closure. [Grannys Flat](https://www.exploreoutdoors.vic.gov.au/activities/camping/grannys-flat) (4697) had five empty fields in December and a published winter closure. This illustrates why a December snapshot cannot establish year-round access. [Toorongo Falls](https://www.exploreoutdoors.vic.gov.au/activities/camping/toorongo-falls) has two separate records, one blank (5585) and one fully closed (5300). Keep the serial numbers separate.

[FFMVic](https://www.ffm.vic.gov.au/permits-and-regulations/closures-of-parks-and-forests) directs visitors to the [Public Access Map](https://mapshare.vic.gov.au/webmap/publicaccess/) and warns of delays for unplanned closures. Public safety zones and signs can restrict entry independently. A second view of the same records would not be independent verification.

For now, show “Opening status unverified” for blanks. Retain full closures past estimated reopening dates until the source clears them. If DEECA confirms a null convention, implement “no closure recorded” separately from “confirmed open”. Require fresh data, no conflicting fields, a seasonal and area restriction check, verified tenure, site permission and a current CFA declaration before reconsidering ranking. Test cases should include the three sites above.

## What the licence covers

The [specific DataVic resource](https://discover.data.vic.gov.au/dataset/cfa-data-feeds-for-incidents-total-fire-bans-fire-danger-ratings-and-latest-news/resource/6f75a52a-1fd2-4ac4-abf5-e7ee996b351c) links to the [exact statewide RSS URL](https://www.cfa.vic.gov.au/cfa/rssfeed/tfbfdrforecast_rss.xml) used by the provider. It lists CC BY 4.0 and a metadata update of 13 June 2024. This is stronger evidence than a catalogue-wide default.

- If it covers the live data, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/legalcode.en) permits adaptation and redistribution including commercial use. Credit the designated creator, retain supplied copyright, licence and disclaimer notices, link to the source and licence, disclose transformations, avoid implied endorsement and impose no additional restrictions on the licensed material. A compliant grant is irrevocable. It does not guarantee continued access to a live endpoint.
- [CFA’s RSS terms](https://www.cfa.vic.gov.au/rss-feeds) describe personal, non-commercial reader use, unchanged content and links, displayed CFA backlinks and potential withdrawal. They direct developers to Emergency Management Victoria. The developer links on that page cover incidents and planned burns. They do not establish a developer licence for district declarations. A free public app still transforms and republishes data.
- [DataVic publishing guidance, section 7.5.1](https://www.data.vic.gov.au/datavic-access-policy-guidelines/publishing-datasets) expects agency and directory terms to match. It provides no clear way for this app to resolve the inconsistency. Confirm scope and automated access in writing before public distribution. This is a release recommendation, not a claim that CC BY itself requires additional permission.

If confirmed, place a linked credit near the status and in data notices, for example “Country Fire Authority, Victoria · [Total Fire Bans and Fire Danger Ratings](https://www.cfa.vic.gov.au/warnings-restrictions/total-fire-bans-and-ratings) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). District declarations extracted and matched to campsites by Campfire Allowed Near Me. No endorsement implied.” Preserve any additional supplied notices and links. Credit DEECA and Vicmap separately.

CFA recommends checking its website when a reader cannot refresh every five minutes. That advice is not a licence term or a service guarantee. The scheduled NSW run and 15-minute client refresh cannot maintain the preview’s five-minute validity. Before rollout, agree on an acceptable polling interval, refresh declarations separately from geometry, and expire missing or stale results on the client.

## Requests ready to send

**DEECA** — Use the contact listed in the [dataset dictionary](https://metashare.maps.vic.gov.au/geonetwork/srv/api/records/b17d4d92-461f-500b-b023-1340f811681b/formatters/sdm-html?root=div-sdm) or [DataVic enquiries](https://www.data.vic.gov.au/contact-us).

> We are building a public campsite finder. For published RECWEB_SITE camping records, does a null CLOS_STAT mean open, no recorded closure, or unknown? Is OPEN ever issued? How should we handle Dogs Grave 10265 with a null status and FIRE reason, or a full closure after CLOS_OPEN? Which feed covers seasonal, emergency and area closures, how quickly is it updated, and does MapShare use the same records?

**CFA and EMV** — Send via [CFA enquiries](https://www.cfa.vic.gov.au/contact) and [VicEmergency’s developer enquiry route](https://support.emergency.vic.gov.au/hc/en-gb/articles/235717508-How-do-I-access-the-VicEmergency-data-feed). The latter is dated 2019. Ask [DataVic](https://www.data.vic.gov.au/contact-us) to reconcile the resource record.

> We want to fetch https://www.cfa.vic.gov.au/cfa/rssfeed/tfbfdrforecast_rss.xml server-side, extract district declarations, join them to campsite coordinates and publish timestamped status values in a public JSON snapshot and map. DataVic resource 6f75a52a-1fd2-4ac4-abf5-e7ee996b351c lists CC BY 4.0, while CFA’s RSS terms restrict reader reuse. Does the licence apply to ongoing updates and this derived output? Please confirm the approved developer endpoint, permitted polling and caching, attribution, backlinks, disclaimer requirements and whether registration is needed.
