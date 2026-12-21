import { Anchor, Text } from "@mantine/core";
import type { ForestPoint } from "../../../shared/contracts.js";
import { parkAlertsUrl } from "../../../shared/queensland.js";

export function QueenslandAccess({ forest }: { forest: ForestPoint }) {
  const data = forest.queensland;
  return (
    <Text size="xs" c="dimmed">
      {forest.areas[0]?.banStatusText} · {data?.council ?? "Council unverified"}.
      {" "}{!data?.alertsComplete ? "Alert coverage incomplete." :
        !data.site ? "Park match unverified." : forest.closureNotices?.length ? "Check park notices." : "Access unconfirmed."}
      {" "}<Anchor size="xs" href={parkAlertsUrl} target="_blank" rel="noreferrer">QPWS alerts</Anchor>
    </Text>
  );
}
