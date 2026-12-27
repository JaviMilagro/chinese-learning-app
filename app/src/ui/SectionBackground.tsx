import type { ReactNode } from "react";
import { sectionVariables } from "../lib/theme";
import { MiZiGrid } from "./MiZiGrid";
import styles from "./SectionBackground.module.css";

// Vocabulary's card has another behind it.
const SecondCard = () => <span aria-hidden="true" className={styles.behind} />;

const Glyph = ({ of, place }: { of: string; place: string | undefined }) => (
  <span
    aria-hidden="true"
    lang="zh-CN"
    className={`${String(styles.glyph)} ${String(place)}`}
  >
    {of}
  </span>
);

// Circles round one centre, as the prototypes draw them: each by its radius and
// how strong its line is, from the outside in.
const RINGS = {
  listening: {
    size: 300,
    box: 300,
    width: 2,
    circles: [
      [142, 0.09],
      [106, 0.13],
      [70, 0.16],
    ],
  },
  testme: {
    size: 260,
    box: 200,
    width: 10,
    circles: [
      [96, 0.12],
      [68, 0.16],
      [40, 0.2],
    ],
  },
  talk: {
    size: 340,
    box: 340,
    width: 1.5,
    circles: [
      [154, 0.09],
      [116, 0.11],
      [78, 0.12],
    ],
  },
  "sign-in": {
    size: 320,
    box: 320,
    width: 1.5,
    circles: [
      [148, 0.08],
      [110, 0.1],
      [72, 0.12],
    ],
  },
  onboarding: {
    size: 280,
    box: 280,
    width: 1.5,
    circles: [
      [130, 0.08],
      [92, 0.11],
    ],
  },
} as const;

function Rings({
  of,
  children,
}: {
  of: keyof typeof RINGS;
  children?: ReactNode;
}) {
  const { size, box, width, circles } = RINGS[of];
  const centre = box / 2;
  return (
    <svg
      aria-hidden="true"
      data-rings={of}
      width={size}
      height={size}
      viewBox={`0 0 ${String(box)} ${String(box)}`}
      className={`${String(styles.rings)} ${String(styles[of])}`}
    >
      {circles.map(([radius, opacity]) => (
        <circle
          key={radius}
          cx={centre}
          cy={centre}
          r={radius}
          strokeWidth={width}
          strokeOpacity={opacity}
        />
      ))}
      {children}
    </svg>
  );
}

type Backdrop =
  | { section: "writing" | "vocabulary" | "talk" }
  // `hub`: what only the section's first screen draws.
  | { section: "listening" | "testme"; hub?: boolean }
  // Profile's screens draw nothing behind.
  | { section: "account"; art?: "sign-in" | "onboarding" };

function behind(backdrop: Backdrop) {
  switch (backdrop.section) {
    case "writing":
      return (
        <>
          <MiZiGrid className={styles.grid} />
          <Glyph of="写" place={styles.writing} />
        </>
      );
    case "vocabulary":
      return (
        <>
          <SecondCard />
          <Glyph of="词" place={styles.vocabulary} />
        </>
      );
    case "listening":
      return (
        <>
          <Rings of="listening" />
          {backdrop.hub && <Glyph of="听" place={styles.listening} />}
        </>
      );
    case "talk":
      return <Rings of="talk" />;
    case "testme":
      return (
        <Rings of="testme">
          {backdrop.hub && <circle cx="100" cy="100" r="12" data-dot />}
        </Rings>
      );
    case "account":
      return (
        backdrop.art && (
          <>
            <Rings of={backdrop.art} />
            {backdrop.art === "sign-in" && (
              <Glyph of="学" place={styles.signInGlyph} />
            )}
          </>
        )
      );
  }
}

// The page of a section's screen: its gradient, its colours for everything
// inside, and what is drawn behind.
export function SectionBackground({
  children,
  ...backdrop
}: Backdrop & { children: ReactNode }) {
  return (
    <div className={styles.page} style={sectionVariables(backdrop.section)}>
      <div className={styles.column}>
        {behind(backdrop)}
        {children}
      </div>
    </div>
  );
}
