import { useState } from "react";
import { IconHeart } from "@tabler/icons-react";
import { Anchor, Text, Modal } from "@mantine/core";

export const AppFooter = () => {
  const [credits, setCredits] = useState(false);
  return (
    <footer className="app-footer">
      <Text size="xs" c="dimmed" component="span">
        Data sourced from{" "}
        <Anchor href="https://www.forestrycorporation.com.au" target="_blank" rel="noreferrer" size="xs">
          Forestry Corporation of NSW
        </Anchor>
        {" "}and{" "}
        <Anchor href="https://www.rfs.nsw.gov.au" target="_blank" rel="noreferrer" size="xs">
          NSW RFS
        </Anchor>
        . Not official — always verify before lighting a fire.
      </Text>
      <Anchor component="button" type="button" size="xs" onClick={() => setCredits(true)}>
        Victoria · CFA &amp; DataVic credits
      </Anchor>
      <Modal opened={credits} onClose={() => setCredits(false)} title="Victorian data sources" centered>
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
      </Modal>
      <Text size="xs" c="dimmed" component="span">
        Built with <IconHeart size={12} stroke={1.5} color="red" fill="red" style={{ verticalAlign: "middle" }} /> in Sydney by{" "}
        <Anchor href="https://github.com/Maxim-Mazurok" target="_blank" rel="noreferrer" size="xs">
          Maxim Mazurok{/* cspell:words Mazurok */}
        </Anchor>
        {" · "}
        <Anchor href="https://github.com/Maxim-Mazurok/campfire-allowed-near-me" target="_blank" rel="noreferrer" size="xs">
          GitHub
        </Anchor>
      </Text>
    </footer>
  );
};
