// Hanzi Writer reads whichever finger is first on the glass and ends a stroke
// when any finger lifts, so a resting thumb would spoil every stroke. It is
// kept from the touch events and given the one finger that began the stroke in
// its drawing, as the mouse events it also takes.

export function followOneFinger(
  box: HTMLElement,
  drawing: Element,
  stroke: {
    end: () => void;
    // Ends it without its being checked.
    drop: () => void;
  },
): () => void {
  let finger: number | null = null;
  const mine = (event: TouchEvent) =>
    Array.from(event.changedTouches).find(
      (touch) => touch.identifier === finger,
    );
  const send = (type: "mousedown" | "mousemove", { clientX, clientY }: Touch) =>
    drawing.dispatchEvent(
      new MouseEvent(type, { bubbles: true, clientX, clientY }),
    );
  const handle = (event: TouchEvent) => {
    event.stopPropagation();
    // No scroll, and no mouse events of the browser's own after it.
    if (event.cancelable) event.preventDefault();
    if (event.type === "touchstart") {
      const [first] = Array.from(event.changedTouches);
      if (finger !== null || !first) return;
      finger = first.identifier;
      send("mousedown", first);
      return;
    }
    const touch = mine(event);
    if (!touch) return;
    if (event.type === "touchmove") {
      send("mousemove", touch);
      return;
    }
    finger = null;
    if (event.type === "touchend") stroke.end();
    else stroke.drop();
  };
  const types = ["touchstart", "touchmove", "touchend", "touchcancel"] as const;
  const how = { capture: true, passive: false };
  for (const type of types) box.addEventListener(type, handle, how);
  return () => {
    for (const type of types) box.removeEventListener(type, handle, how);
  };
}
