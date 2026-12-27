import { useEffect, useRef } from "react";
import type { OrbMode } from "../lib/theme";
import styles from "./NeuralOrb.module.css";
import { orbOn } from "./orbDrawing";

// A frame no sooner than this after the last, in ms: a screen of 120 Hz would
// turn it twice as fast.
const FRAME = 15;
const STILL = "(prefers-reduced-motion: reduce)";

// The voice orb of Talk To Me and HSK Speaking, `size` px across, smaller where
// there is no room. It is a picture only: the screen says in words what it
// shows. For a learner who asks for less motion it stands still.
export function NeuralOrb({ size, mode }: { size: number; mode: OrbMode }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  // Read by the running animation, so that a new mode goes on from where the
  // orb stands.
  const current = useRef(mode);
  const redraw = useRef<() => void>(() => undefined);

  useEffect(() => {
    const element = canvas.current;
    const ctx = element?.getContext("2d");
    if (!element || !ctx) return;
    const sharp = Math.min(window.devicePixelRatio || 1, 2);
    element.width = element.height = size * sharp;
    ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
    const draw = orbOn(ctx, size);
    const still = window.matchMedia(STILL);
    let waiting = 0;
    let last = 0;
    const next = (time: number) => {
      waiting = requestAnimationFrame(next);
      if (time - last < FRAME) return;
      last = time;
      draw(current.current);
    };
    const start = () => {
      cancelAnimationFrame(waiting);
      draw(current.current);
      if (!still.matches) waiting = requestAnimationFrame(next);
    };
    redraw.current = () => {
      if (still.matches) draw(current.current);
    };
    start();
    still.addEventListener("change", start);
    return () => {
      cancelAnimationFrame(waiting);
      still.removeEventListener("change", start);
    };
  }, [size]);

  useEffect(() => {
    current.current = mode;
    redraw.current();
  }, [mode]);

  return (
    <span
      aria-hidden="true"
      data-orb={mode}
      className={styles.orb}
      style={{ width: size }}
    >
      <canvas ref={canvas} className={styles.canvas} />
    </span>
  );
}
