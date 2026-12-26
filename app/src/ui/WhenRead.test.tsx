// What stands in for a screen whose file has not been read.

import { act, render, renderHook, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { useLoaded, WhenRead } from "./WhenRead";

const shown = (value: string | undefined) =>
  render(
    <WhenRead value={value} failure="It could not be loaded.">
      {(read) => <p>{read}</p>}
    </WhenRead>,
  );

test("it says it is loading, then shows what was read", () => {
  const { rerender } = shown(undefined);
  expect(screen.getByRole("status")).toHaveTextContent("Loading");
  rerender(
    <WhenRead value="Once upon a time" failure="It could not be loaded.">
      {(read) => <p>{read}</p>}
    </WhenRead>,
  );
  expect(screen.getByText("Once upon a time")).toBeInTheDocument();
  expect(screen.queryByRole("status")).toBeNull();
});

// A read that ends when the test says so.
const slow = () => {
  const end = vi.fn<(value: string) => void>();
  const promise = new Promise<string>((done) => {
    end.mockImplementation(done);
  });
  return { load: () => promise, end };
};

test("another load is waited for, and a late answer is dropped", async () => {
  const [one, two, three] = [slow(), slow(), slow()];
  const { result, rerender } = renderHook(({ load }) => useLoaded(load), {
    initialProps: { load: one.load },
  });
  await act(async () => {
    one.end("one");
    await one.load();
  });
  expect(result.current).toBe("one");
  rerender({ load: two.load });
  expect(result.current).toBeUndefined();
  rerender({ load: three.load });
  await act(async () => {
    three.end("three");
    await three.load();
  });
  await act(async () => {
    two.end("two");
    await two.load();
  });
  expect(result.current).toBe("three");
});

// docs/contracts/app.md, Routes: a part that is gone is for the app to say.
test("a file that cannot be loaded is said once", () => {
  render(
    <WhenRead value="failed" failure="The stories could not be loaded.">
      {() => null}
    </WhenRead>,
  );
  expect(screen.getByRole("alert")).toHaveTextContent(
    "The stories could not be loaded.",
  );
  // After a new version, the app's own message is enough.
  act(() => {
    dispatchEvent(new Event("vite:preloadError"));
  });
  expect(screen.queryByRole("alert")).toBeNull();
});

// The quiz mounts a second reader after the first one has failed.
test("one that appears after the failure says nothing either", () => {
  act(() => {
    dispatchEvent(new Event("vite:preloadError"));
  });
  render(
    <WhenRead value="failed" failure="It could not be loaded.">
      {() => null}
    </WhenRead>,
  );
  expect(screen.queryByRole("alert")).toBeNull();
});
