// For a button that appears where another was: it takes no second tap of a
// double tap. A mouse says which click in a row one is. A browser may count
// every tap of a finger as the first, so a tap that soon after another is left
// out too: what was under the finger has only just changed. Keyboard clicks come
// with a count of 0 and are never held back.

const SETTLE_MS = 350;

let finger = false;
let previous = -Infinity;
let latest = -Infinity;

window.addEventListener(
  "pointerdown",
  (event) => {
    finger = event.pointerType === "touch";
  },
  true,
);
// Every click, before the button hears of it: not only those of the buttons
// below change the screen.
window.addEventListener(
  "click",
  () => {
    previous = latest;
    latest = performance.now();
  },
  true,
);

export const once = (act: () => void) => (clicks: number) => {
  if (clicks > 1) return;
  if (clicks === 1 && finger && latest - previous < SETTLE_MS) return;
  act();
};
