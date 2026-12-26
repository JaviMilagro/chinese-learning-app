// What the tests of the Account screens share. Used by tests only.

import { act, fireEvent, screen } from "@testing-library/react";
import { vi } from "vitest";

export const button = (name: string | RegExp) =>
  screen.getByRole("button", { name });
export const click = (name: string | RegExp) => {
  fireEvent.click(button(name));
};
export const connection = (online: boolean) => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(online);
  act(() => {
    dispatchEvent(new Event(online ? "online" : "offline"));
  });
};
// Lets the effects run that a change on screen may have left waiting.
export const effects = () =>
  act(() => new Promise<void>((done) => setImmediate(done)));
// Past the moment in which a sheet's new answer takes no press, without waiting.
export const later = async () => {
  // First the effect that starts that moment.
  await effects();
  vi.spyOn(performance, "now").mockReturnValue(performance.now() + 1000);
};
