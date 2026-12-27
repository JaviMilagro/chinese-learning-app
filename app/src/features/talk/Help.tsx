// The "I'm stuck" drawer (docs/talk-to-me.md §4.2): 小雅's last line in
// English, and two replies the learner could say.

import type { Help as Found } from "./agent";
import styles from "./live.module.css";

export function Help({ id, found }: { id: string; found?: Found }) {
  return (
    <section id={id} aria-label="English help" className={styles.help}>
      <div aria-live="polite">
        {found ? (
          <>
            {found.lastLineEn && (
              <>
                <p className={styles.sound}>小雅 just said</p>
                <p>{found.lastLineEn}</p>
              </>
            )}
            {found.replies.length > 0 && (
              <>
                <p
                  className={`${String(styles.sound)} ${String(styles.could)}`}
                >
                  You could say:
                </p>
                <ul>
                  {found.replies.map((reply, at) => (
                    <li key={at}>
                      <span lang="zh-CN">{reply.zh}</span>
                      {reply.pinyin && (
                        <span lang="zh-Latn" className={styles.sound}>
                          {reply.pinyin}
                        </span>
                      )}
                      {reply.english && (
                        <span className={styles.gloss}>{reply.english}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        ) : (
          <p>Asking 小雅…</p>
        )}
      </div>
    </section>
  );
}
