// The picture answers of the mock exam.

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import type { TestItem } from "../../lib/content-types";
import { fingerTap } from "../../lib/test-touch";
import { Choices } from "./Choices";

afterEach(cleanup);

test("a finger's second tap on a picture does not answer", () => {
  const pick = vi.fn();
  render(
    <Choices
      item={{ type: "listen_pic_match" } as TestItem}
      options={[{ key: "A", image: "a.webp" }]}
      chosen={undefined}
      onPick={pick}
    />,
  );
  const picture = screen.getByRole("button", { name: "Picture A" });
  fingerTap(picture, 10_000);
  fingerTap(picture, 10_150);
  expect(pick).toHaveBeenCalledOnce();
});
