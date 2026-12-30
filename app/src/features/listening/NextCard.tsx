// The clip to hear now (docs/listening.md §3).

import { useId } from "react";
import { Link } from "react-router";
import { duration } from "../../lib/format";
import { clipAddress, seconds, type Clip } from "./clips";
import { Play } from "./icons";
import styles from "./hub.module.css";
import type { Origin } from "./origin";

export function NextCard({
  label,
  clip,
  reason,
  topic,
  from,
}: {
  // What the card is, for a screen reader: "Next clip".
  label: string;
  // None where no clip is on the device and there is no connection.
  clip: Clip | undefined;
  reason: string;
  // The clip's tile, where the screen does not already say it.
  topic?: string | undefined;
  from: Origin;
}) {
  const title = useId();
  return (
    <section className={styles.next} aria-label={label}>
      {clip ? (
        <>
          <p className={styles.meta}>
            <span className={styles.reason}>{reason}</span>{" "}
            <span>
              {topic && `${topic} · `}
              {duration(seconds(clip))}
            </span>
          </p>
          <div className={styles.titles}>
            <h2 id={title}>{clip.titleEn}</h2>
            <p>
              <span lang="zh-CN">{clip.titleZh}</span> ·{" "}
              <span lang="zh-Latn">{clip.titlePinyin}</span>
            </p>
          </div>
          <Link
            to={clipAddress(clip.id)}
            state={from}
            className={styles.listen}
            aria-describedby={title}
          >
            <Play />
            Listen
          </Link>
        </>
      ) : (
        <p className={styles.none}>Connect to get clips</p>
      )}
    </section>
  );
}
