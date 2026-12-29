// The Games screen (docs/vocabulary.md 5.7): one large card for each game.

import { Link, Navigate } from "react-router";
import { TONES } from "../../lib/tones";
import { ScreenHeader } from "../../ui/ScreenHeader";
import { SectionBackground } from "../../ui/SectionBackground";
import { useLeave } from "../../ui/useLeave";
import { listedGames } from "./gameList";
import styles from "./games.module.css";
import { ToneShape } from "./ToneShape";

export function Games() {
  const leave = useLeave("/vocabulary");
  const games = listedGames();
  if (games.length === 0) return <Navigate to="/vocabulary" replace />;
  return (
    <SectionBackground section="vocabulary">
      <ScreenHeader
        backLabel="Back to Vocabulary"
        onBack={leave}
        title="Games"
      />
      {games.map((game) => (
        <Link key={game.id} to={game.path} className={styles.game}>
          <span className={styles.gameTitle}>{game.title}</span>{" "}
          <span className={styles.gameText}>{game.text}</span>
          <span className={styles.samples} aria-hidden="true">
            {TONES.map(({ tone }) => (
              <span key={tone}>
                <ToneShape tone={tone} />
              </span>
            ))}
          </span>
        </Link>
      ))}
    </SectionBackground>
  );
}
