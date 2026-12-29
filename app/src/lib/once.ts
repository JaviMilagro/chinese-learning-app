// Against a double tap: a button that appears where another was takes no second
// tap. A mouse says which click in a row one is. A browser may count every tap
// of a finger as the first, so a tap that soon after the last one taken is left
// out too: what was under the finger has only just changed. Keyboard clicks come
// with a count of 0 and are never held back. A button whose second quick tap
// means something of its own, such as play and stop, goes by the count alone.

const SETTLE_MS = 350;

let finger = false;
let previous = -Infinity;
let latest = -Infinity;

// One clock for the whole app: a click on a button that never asks counts too.
// The browser tests import ui/press, and so this file, in Node, where there is
// no window.
/* v8 ignore else */
if (typeof window !== "undefined") {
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
}

// Whether a click is to be acted on, asked once for each. One left out does not
// hold back the next.
export function tapCounts(clicks: number) {
  const second =
    clicks > 1 || (clicks === 1 && finger && latest - previous < SETTLE_MS);
  if (second) latest = previous;
  return !second;
}

export const once = (act: () => void) => (clicks: number) => {
  if (tapCounts(clicks)) act();
};
