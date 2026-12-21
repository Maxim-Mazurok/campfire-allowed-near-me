import { Anchor, Text } from "@mantine/core";
import type { ForestPoint } from "../../../shared/contracts.js";
import { accessMap, siteExpiry } from "../../../shared/victoria.js";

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
