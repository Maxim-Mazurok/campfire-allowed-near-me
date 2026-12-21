import { qfdUrl, parkAlertsUrl } from "../../../shared/queensland.js";
import { Anchor, Modal, Text } from "@mantine/core";

export default function VictoriaCredits({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  return (
    <Modal opened={opened} onClose={onClose} title="Victoria and Queensland data sources" centered>
      <Text size="sm">
        Victoria · State of Victoria (DEECA){" "}
        <Anchor size="xs" href="https://discover.data.vic.gov.au/dataset/recreation-sites">Recreation Sites</Anchor>,{" "}
        <Anchor size="xs" href="https://discover.data.vic.gov.au/dataset/public-land-management-plm25">PLM25</Anchor> and{" "}
        <Anchor size="xs" href="https://discover.data.vic.gov.au/dataset/vicmap-admin-country-fire-authority-cfa-total-fire-ban-district-polygon">Vicmap</Anchor>.
        {" "}Country Fire Authority{" "}
        <Anchor size="xs" href="https://www.cfa.vic.gov.au/cfa/rssfeed/tfbfdrforecast_rss.xml">district declarations</Anchor>{" "}
        extracted and matched to campsites under{" "}
        <Anchor size="xs" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</Anchor>.
        No agency endorsement.{" "}
        <Anchor size="xs" href="https://www.cfa.vic.gov.au/warnings-restrictions/total-fire-bans-and-ratings">Check CFA</Anchor>
      </Text>
      <Text size="sm" mt="md">
        Queensland · State of Queensland{" "}
        <Anchor href="https://www.data.qld.gov.au/dataset/built-features-queensland-series/resource/2812f4e7-c2ea-4ca6-9c18-b6975b81aff1">QSpatial tourist points</Anchor>{" "}
        filtered and matched under <Anchor href="https://creativecommons.org/licenses/by/4.0/">Creative Commons Attribution 4.0</Anchor>.
        {" "}<Anchor href={qfdUrl}>Queensland Fire Department</Anchor> council bans and emergencies.
        {" "}Queensland Parks and Wildlife Service{" "}
        <Anchor href="https://parks.qld.gov.au/camping/fires">campground rules</Anchor> and{" "}
        <Anchor href={parkAlertsUrl}>park alerts</Anchor>. Check current orders and signs on site.
      </Text>
    </Modal>
  );
}
