// Home's doors to the sections (design/Main.dc.html). A section that has no
// screen yet is shown, but leads nowhere.

import type { ReactNode } from "react";
import { Link } from "react-router";
import { sectionVariables, type Section } from "./lib/theme";
import styles from "./HomeTiles.module.css";
import { MiZiGrid } from "./ui/MiZiGrid";
import { NeuralOrb } from "./ui/NeuralOrb";

// The paths of the sections that can be opened.
export type Built = Partial<Record<Section | "talk", string>>;

// Writing's character on its practice grid.
const writing = (
  <g transform="rotate(-6 62 62)">
    <MiZiGrid>
      <text x="62" y="98" className={styles.brush}>
        写
      </text>
    </MiZiGrid>
  </g>
);

// Vocabulary's two word cards.
const vocabulary = (
  <>
    <rect
      x="26"
      y="14"
      width="96"
      height="120"
      rx="14"
      transform="rotate(12 74 74)"
      className={styles.behind}
    />
    <g transform="rotate(-5 62 66)">
      <rect
        x="14"
        y="6"
        width="96"
        height="120"
        rx="14"
        className={styles.card}
      />
      <text x="62" y="68" className={styles.word}>
        词汇
      </text>
      <text x="62" y="92" className={styles.reading}>
        cíhuì
      </text>
    </g>
  </>
);

// The heights of Listening's sound wave.
const WAVE = [18, 34, 26, 52, 40, 70, 46, 30, 58, 38, 22, 44, 28, 16];

// Listening's headphones inside rings of sound, above its wave.
const listening = (
  <>
    {[96, 74, 52].map((r) => (
      <circle key={r} cx="0" cy="68" r={r} className={styles.ripple} />
    ))}
    <circle cx="38" cy="38" r="30" className={styles.badge} />
    <path
      d="M4 14v-2a8 8 0 0 1 16 0v2M3 16a2 2 0 0 1 4.5 0v3a2 2 0 0 1-4.5 0zM16.5 16a2 2 0 0 1 4.5 0v3a2 2 0 0 1-4.5 0z"
      transform="translate(23 22) scale(1.25)"
      className={styles.icon}
    />
    {WAVE.map((height, i) => (
      <rect
        key={i}
        x={4 + i * 9}
        y={136 - height / 2}
        width="5"
        height={height}
        rx="2.5"
        className={styles.wave}
      />
    ))}
  </>
);

// Test Me's target, with a tick beside it.
const testme = (
  <>
    {[96, 68, 40].map((r) => (
      <circle key={r} cx="124" cy="86" r={r} className={styles.target} />
    ))}
    <circle cx="124" cy="86" r="12" className={styles.bull} />
    <circle cx="34" cy="150" r="17" className={styles.badge} />
    <path d="M26 150.5l5.5 5.5L43 144" className={styles.tick} />
  </>
);

const TILES: {
  section: Section;
  chinese: string;
  pinyin: string;
  name: string;
  art: ReactNode;
}[] = [
  {
    section: "writing",
    chinese: "写作",
    pinyin: "xiězuò",
    name: "Writing",
    art: writing,
  },
  {
    section: "vocabulary",
    chinese: "词汇",
    pinyin: "cíhuì",
    name: "Vocabulary",
    art: vocabulary,
  },
  {
    section: "listening",
    chinese: "听力",
    pinyin: "tīnglì",
    name: "Listening",
    art: listening,
  },
  {
    section: "testme",
    chinese: "测试",
    pinyin: "cèshì",
    name: "Test Me",
    art: testme,
  },
];

// A link where the section can be opened, and plain text where it cannot.
// "Coming soon" stays with the name, clear of the orb.
function Door({
  to,
  className = "",
  style,
  words,
  art,
}: {
  to: string | undefined;
  className: string | undefined;
  style?: Record<string, string>;
  words: ReactNode;
  art?: ReactNode;
}) {
  const inside = (
    <>
      <span className={styles.words}>
        {words}
        {!to && <span className={styles.soon}>Coming soon</span>}
      </span>
      {art}
    </>
  );
  return to ? (
    <Link to={to} className={className} style={style}>
      {inside}
    </Link>
  ) : (
    <div className={`${className} ${styles.closed ?? ""}`} style={style}>
      {inside}
    </div>
  );
}

export function HomeTiles({ built }: { built: Built }) {
  return (
    <nav aria-label="Sections" className={styles.sections}>
      <ul className={styles.tiles}>
        {TILES.map(({ section, chinese, pinyin, name, art }) => (
          <li key={section} className={styles[section]}>
            <Door
              to={built[section]}
              className={styles.tile}
              style={sectionVariables(section)}
              words={
                <>
                  <span className={styles.chinese}>
                    <span lang="zh-CN">{chinese}</span> ·{" "}
                    <span lang="zh-Latn">{pinyin}</span>
                  </span>
                  <span className={styles.name}>{name}</span>
                </>
              }
              art={
                <svg
                  aria-hidden="true"
                  viewBox="0 0 124 180"
                  className={styles.art}
                >
                  {art}
                </svg>
              }
            />
          </li>
        ))}
        {/* The voice orb, behind the name. It stays outside the door, which
            changes element as it opens: the orb is not made anew. */}
        <li className={styles.centre}>
          <div className={styles.round}>
            <Door
              to={built.talk}
              className={styles.orb}
              words={<span className={styles.talk}>Talk To Me</span>}
            />
            <span className={styles.sphere}>
              <NeuralOrb size={212} mode="idle" />
            </span>
          </div>
        </li>
      </ul>
    </nav>
  );
}
