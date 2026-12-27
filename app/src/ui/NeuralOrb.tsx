import { useEffect, useRef } from "react";
import type { OrbMode } from "../lib/theme";
import styles from "./NeuralOrb.module.css";
import { orbOn } from "./orbDrawing";

// About thirty frames a second are drawn, whatever the screen's rate: this
// long, in ms, a little under a thirtieth of a second, lies between two.
const FRAME = 31;
// The drawing moves by sixtieths of a second (ui/orbDrawing), and after a stall
// by no more than this much at once.
const TICK = 1000 / 60;
const LONGEST = 100;
const STILL = "(prefers-reduced-motion: reduce)";

// The voice orb of Talk To Me and HSK Speaking. `size` is the picture's width in
// px, the width of the drawing's circle inside its white ring; the ring comes on
// top. Smaller where there is no room. It is a picture only: the screen says in
// words what it shows. For a learner who asks for less motion it stands still,
// and nothing is drawn while it is out of view.
export function NeuralOrb({ size, mode }: { size: number; mode: OrbMode }) {
  // The start screen's ring is heavier than that of the smaller orbs.
  const ring = size >= 196 ? 6 : 4;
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
    let last: number | undefined;
    let seen = true;
    const next = (time: number) => {
      waiting = requestAnimationFrame(next);
      if (last === undefined) last = time;
      const passed = time - last;
      if (passed < FRAME) return;
      last = time;
      draw(current.current, Math.min(passed, LONGEST) / TICK);
    };
    const start = () => {
      cancelAnimationFrame(waiting);
      last = undefined;
      if (!seen) return;
      if (still.matches) draw(current.current);
      else {
        draw(current.current, 1);
        waiting = requestAnimationFrame(next);
      }
    };
    redraw.current = () => {
      if (seen && still.matches) draw(current.current);
    };
    start();
    still.addEventListener("change", start);
    const view = new IntersectionObserver((entries) => {
      const now = entries.at(-1)?.isIntersecting ?? seen;
      if (now === seen) return;
      seen = now;
      start();
    });
    view.observe(element);
    return () => {
      cancelAnimationFrame(waiting);
      still.removeEventListener("change", start);
      view.disconnect();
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
      style={{ width: size + 2 * ring, borderWidth: ring }}
    >
      <canvas ref={canvas} className={styles.canvas} />
    </span>
  );
}
