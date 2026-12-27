// No talk starts without a network (docs/talk-to-me.md, error states). The
// screen says so where a tap asks for one, until the network is back.

import { useCallback, useEffect, useRef, type MouseEvent } from "react";
import { useMessage } from "../../ui/focus";
import { useOnline } from "../../ui/useOnline";

const SAID = "Voice chat needs an internet connection.";

export function useNoNetwork() {
  const online = useOnline();
  const [notice, say] = useMessage();
  // Where the buttons are, the one tapped, and whether it was refused.
  const place = useRef<HTMLDivElement>(null);
  const tapped = useRef<Element | null>(null);
  const refused = useRef(false);
  const remember = useCallback((event: MouseEvent) => {
    tapped.current = (event.target as Element).closest("button");
  }, []);
  // Asked at each tap: false says why, and nothing is to start.
  const reached = useCallback(() => {
    if (navigator.onLine) return true;
    refused.current = true;
    say(SAID);
    return false;
  }, [say]);
  useEffect(() => {
    if (!online || !refused.current) return;
    refused.current = false;
    // The message goes: if it has the focus, the button gets it back.
    const at = document.activeElement;
    const held = at === document.body || at?.textContent === SAID;
    say(null);
    if (!held) return;
    const back = tapped.current?.isConnected
      ? tapped.current
      : place.current?.querySelector("button");
    (back as HTMLElement | null)?.focus();
  }, [online, say]);
  return { notice: online ? null : notice, reached, place, remember };
}
