// docs/contracts/content.md, Serving: the three credits. The sources are in
// data/hsk/README.md, data/strokes/README.md and scripts/characters/mmah/.

import { Sheet } from "../../ui/Sheet";
import styles from "./profile.module.css";

function Source({ to, children }: { to: string; children: string }) {
  return (
    <a href={to} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}

const CC_BY_SA = "https://creativecommons.org/licenses/by-sa/4.0/";

export function Credits({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title="Credits" onClose={onClose}>
      <ul className={styles.credits}>
        <li>
          <strong>Word lists and meanings:</strong> word lists © Mani, from{" "}
          <Source to="https://github.com/krmanik/HSK-3.0">HSK-3.0</Source>;
          meanings from <Source to="https://cc-cedict.org/">CC-CEDICT</Source>.{" "}
          <Source to={CC_BY_SA}>CC BY-SA 4.0</Source>.
        </li>
        <li>
          <strong>Stroke data:</strong>{" "}
          <Source to="https://github.com/chanind/hanzi-writer-data">
            hanzi-writer-data
          </Source>
          , from Make Me a Hanzi.{" "}
          <Source to="https://github.com/chanind/hanzi-writer-data/blob/master/ARPHICPL.TXT">
            Arphic Public License
          </Source>
          .
        </li>
        <li>
          <strong>Character component groups:</strong> from{" "}
          <Source to="https://github.com/skishore/makemeahanzi">
            Make Me a Hanzi
          </Source>
          .{" "}
          <Source to="https://www.gnu.org/licenses/lgpl-3.0.html">
            LGPL v3 or later
          </Source>
          .
        </li>
      </ul>
      <p className={styles.credits}>
        <Source to="/licenses/packages.html">Software licences</Source>
      </p>
    </Sheet>
  );
}
