# 5. Verify Victorian campsites separately from NSW forests

Date: 2026-12-21

## Status

Accepted

## Context

NSW forest bans describe a different jurisdiction from Victorian campsite rules. A weather rating cannot establish a declaration. Victorian campsite records include optional closure fields and can fall on other land tenures.

## Decision

Use DataVic Recreation Sites points, PLM25 State forest polygons and Vicmap CFA districts. Match an explicit CFA declaration for the Melbourne date. Keep standing permission, opening evidence and declaration freshness separate. Preserve points with incomplete evidence for browsing. Only verified records can rank. Append Victorian sites after scheduled NSW generation. When DataVic supplies blank closure fields, presume access for both standard rankings only if tenure, standing rules, access, freshness and district checks pass. Disclose the assumption alongside the result. A missing status field, outstanding notice or unresolved condition excludes the site. Refresh declarations separately through a Pages Function using a fixed upstream URL and a one-minute edge cache. Active clients check every two minutes.

## Consequences

Victoria adds WFS requests and a short-lived declaration check. Batch spatial queries to avoid downloading the statewide land dataset. A null closure status cannot establish that a site is open. We rely on the specific DataVic resource’s CC BY 4.0 listing with attribution, links and transformation disclosure. The CFA RSS reader terms differ and the agencies have not clarified this conflict. Review any change to terms or access. A failed refresh suppresses affected suggestions and leaves the markers visible. See the [source review](../../research/09-vic-qld-source-review.md).
