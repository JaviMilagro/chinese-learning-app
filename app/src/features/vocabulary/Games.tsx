// The Games screen (docs/vocabulary.md 5.7): one large card for each game.

import { Link, Navigate } from "react-router";
import { useProfile } from "../../data/functions";
import { answerTone, toneVariables } from "../../lib/theme";
import { TONES } from "../../lib/tones";
import { Loading } from "../../ui/Loading";
import { ScreenHeader } from "../../ui/ScreenHeader";
import { SectionBackground } from "../../ui/SectionBackground";
import { useLeave } from "../../ui/useLeave";
import { listedGames } from "./gameList";
import styles from "./games.module.css";
import { ToneShape } from "./ToneShape";

// What each card shows of its game.
const SAMPLES = {
  sentences: ["我", "喝", "茶"].map((word) => (
    <span key={word} lang="zh-CN" className={styles.sampleTile}>
      {word}
    </span>
  )),
  tones: TONES.map(({ tone }) => (
    <span key={tone}>
      <ToneShape tone={tone} />
    </span>
  )),
  bubbles: ["买", "卖", "书"].map((word) => (
    <span key={word} lang="zh-CN" className={styles.sampleBubble}>
      {word}
    </span>
  )),
  // A word and its meaning, joined.
  pairs: ["茶", "tea"].map((text) => (
    <span
      key={text}
      lang={text === "tea" ? undefined : "zh-CN"}
      className={styles.samplePair}
      style={toneVariables(answerTone.correct)}
    >
      {text}
    </span>
  )),
};

export function Games() {
  const leave = useLeave("/vocabulary");
  const level = useProfile()?.hskLevel;
  if (!level) return <Loading />;
  const games = listedGames(level);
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
            {SAMPLES[game.id]}
          </span>
        </Link>
      ))}
    </SectionBackground>
  );
}
