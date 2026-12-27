import type { ReactNode } from "react";
import styles from "./HanziWriterBox.module.css";
import { Loading } from "./Loading";
import { MiZiGrid } from "./MiZiGrid";
import type { useHanziWriter } from "./useHanziWriter";

const HOW = "Draw with a finger, pen or mouse.";

// The square a character is written in. It takes a place in the Tab order only
// to say what it is: nothing in it is done with keys, and Tab goes on.
export function HanziWriterBox({
  writer,
  label,
  children,
}: {
  writer: ReturnType<typeof useHanziWriter>;
  // What is to be written here. It must not give away what is asked from memory.
  label: string;
  // What belongs right under the box, over the line for a keyboard's user.
  children?: ReactNode;
}) {
  const { target, state } = writer;
  return (
    <div className={styles.around}>
      <div className={styles.box}>
        <MiZiGrid className={styles.grid} />
        {/* eslint-disable jsx-a11y/no-noninteractive-tabindex -- see above */}
        <div
          ref={target}
          role="img"
          tabIndex={0}
          aria-label={`${label}. ${HOW}`}
          className={styles.target}
        />
        {/* eslint-enable jsx-a11y/no-noninteractive-tabindex -- only that one */}
      </div>
      {children}
      {/* Seen by a keyboard's user; a screen reader has it in the name. */}
      <p className={styles.keys} aria-hidden="true">
        {HOW} Press Tab to move on.
      </p>
      {state === "loading" && <Loading />}
      {state === "failed" && <p role="alert">The writing box could not load</p>}
    </div>
  );
}
