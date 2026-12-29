// What the tests of the screens that play audio share. Used by tests only.

import { act, fireEvent, screen } from "@testing-library/react";
import { vi } from "vitest";

export const button = (name: string | RegExp) =>
  screen.getByRole("button", { name });

// A tap, and the play it may start.
export const tap = async (name: string | RegExp) => {
  await act(async () => {
    fireEvent.click(button(name));
    await Promise.resolve();
  });
};

// The element's own, kept before any spy stands in for it.
const time = Object.getOwnPropertyDescriptor(
  HTMLMediaElement.prototype,
  "currentTime",
);

// jsdom plays nothing. This stands in for the media element: what was asked to
// play, and the events of a clip that ends, breaks or is paused from outside.
export function fakeMedia() {
  const media = {
    element: undefined as unknown as HTMLMediaElement,
    paused: true,
    ended: false,
    broken: false,
    // As WebKit: while a clip plays, its time has moved at every read.
    moving: false,
    // The clips asked for, by their path, in order.
    played: [] as string[],
    emit(event: string, change: () => void) {
      act(() => {
        change();
        media.element.dispatchEvent(new Event(event));
      });
    },
    end() {
      media.emit("ended", () => {
        media.paused = true;
        media.ended = true;
      });
    },
    interrupt() {
      media.emit("pause", () => {
        media.paused = true;
      });
    },
    fail() {
      media.emit("error", () => {
        media.paused = true;
        media.broken = true;
      });
    },
    reach(seconds: number) {
      media.emit("timeupdate", () => {
        media.element.currentTime = seconds;
      });
    },
  };
  const proto = HTMLMediaElement.prototype;
  let moved = 0;
  vi.spyOn(proto, "currentTime", "get").mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    const at = time?.get?.call(this) as number;
    return media.moving && !media.paused ? at + (moved += 0.001) : at;
  });
  vi.spyOn(proto, "paused", "get").mockImplementation(() => media.paused);
  vi.spyOn(proto, "ended", "get").mockImplementation(() => media.ended);
  // Not there to spy on.
  Object.defineProperty(proto, "error", {
    configurable: true,
    get: () => (media.broken ? { code: 4 } : null),
  });
  const play = vi.spyOn(proto, "play").mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    media.element = this;
    media.paused = media.ended = media.broken = false;
    media.played.push(new URL(this.src).pathname.replace("/audio/", ""));
    this.dispatchEvent(new Event("play"));
    return Promise.resolve();
  });
  vi.spyOn(proto, "pause").mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    media.paused = true;
    this.dispatchEvent(new Event("pause"));
  });
  return Object.assign(media, { play });
}
