import { Anchor, Text } from "@mantine/core";
import type { ForestPoint } from "../../../shared/contracts.js";
import { parkAlertsUrl } from "../../../shared/queensland.js";

export function MissingAlertWarning({ announce = false }: { announce?: boolean }) {
  return (
    <Text span size="xs" c="warning.8" role={announce ? "alert" : undefined}>
      One QPWS alert is missing and could affect this site.{" "}
      <Anchor size="xs" href={parkAlertsUrl} target="_blank" rel="noreferrer">Check park alerts</Anchor>
    </Text>
  );
}

export function QueenslandAccess({ forest }: { forest: ForestPoint }) {
  const data = forest.queensland;
  return (
    <Text size="xs" c="dimmed">
      {forest.areas[0]?.banStatusText} · {data?.council ?? "Council unverified"}.
      {" "}{data?.oneAlertMissing ? <MissingAlertWarning /> : (<>
        {!data?.alertsComplete ? "Alert coverage incomplete." :
          !data.site ? "Park match unverified." : forest.closureNotices?.length ? "Check park notices." : "Access unconfirmed."}
        {" "}<Anchor size="xs" href={parkAlertsUrl} target="_blank" rel="noreferrer">QPWS alerts</Anchor>
      </>)}
    </Text>
  );
}
