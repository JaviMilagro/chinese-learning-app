// What Trace and Recall share under their sentence: the box, the line that says
// how it went, and the way past a character whose strokes cannot be loaded.

import type { ReactNode } from "react";
import { Button } from "../../ui/Button";
import { HanziWriterBox } from "../../ui/HanziWriterBox";
import type { useHanziWriter } from "../../ui/useHanziWriter";
import styles from "./practise.module.css";

export function WritingPad({
  writer,
  label,
  said,
  onSkip,
  children,
}: {
  writer: ReturnType<typeof useHanziWriter>;
  label: string;
  said: { text: string; ok: boolean };
  onSkip: () => void;
  children: ReactNode;
}) {
  return (
    <>
      <HanziWriterBox writer={writer} label={label} />
      <p className={styles.status} data-ok={said.ok} role="status">
        {said.text}
      </p>
      {writer.state === "failed" ? (
        <Button onClick={onSkip}>Skip character</Button>
      ) : (
        children
      )}
    </>
  );
}
