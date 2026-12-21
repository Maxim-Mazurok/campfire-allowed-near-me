import { Anchor, Text } from "@mantine/core";
import type { ForestPoint } from "../../../shared/contracts.js";
import { campfireEligibility } from "../../../shared/campfire-eligibility.js";
import { accessMap, cfaPage, siteExpiry } from "../../../shared/victoria.js";

export function VictoriaAccess({ forest }: { forest: ForestPoint }) {
  const site = forest.victoria;
  if (!site || forest.closureStatus === "CLOSED") return null;
  const message = !(siteExpiry(forest) > Date.now()) ? "Site information out of date"
    : site.accessCaution ?? (site.closureEvidence === "UNRECORDED" ? "No closure recorded"
      : site.openConfirmed ? "Reported open" : "Opening status unknown");
  return (
    <Text size="xs" c="dimmed">
      {message} · <Anchor size="xs" href={accessMap} target="_blank" rel="noreferrer">Check access</Anchor>
    </Text>
  );
}

export function VictoriaCandidate({ forests }: { forests: ForestPoint[] }) {
  // Results arrive in straight-line order, independent of partial driving estimates.
  const candidate = forests.find(p => p.state === "VIC" && p.directDistanceKm !== null &&
    campfireEligibility(p) === "CHECK_ACCESS");
  if (!candidate) return null;
  return (
    <Text size="sm" mt={6} data-testid="victoria-candidate">
      Nearest Victorian campsite to check · <strong>{candidate.forestName}</strong>
      {" "}({candidate.directDistanceKm?.toFixed(1)} km straight-line). No closure recorded.
      {" "}Campfire permission unconfirmed. Check{" "}
      <Anchor size="sm" href={accessMap} target="_blank" rel="noreferrer">access</Anchor>,{" "}
      <Anchor size="sm" href={cfaPage} target="_blank" rel="noreferrer">CFA bans</Anchor> and signs on site.
    </Text>
  );
}
