// docs/contracts/app.md, Routes: the paths Home links to.

import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, test } from "vitest";
import { HomeTiles } from "./HomeTiles";

test("a section with a screen is a link, the others are not", () => {
  render(
    <MemoryRouter>
      <HomeTiles built={{ vocabulary: "/vocabulary", talk: "/talk" }} />
    </MemoryRouter>,
  );
  const links = screen.getAllByRole("link");
  expect(links.map((link) => link.getAttribute("href"))).toEqual([
    "/vocabulary",
    "/talk",
  ]);
  expect(links[0]).toHaveAccessibleName(/Vocabulary/);
  expect(links[0]).not.toHaveTextContent("Coming soon");
  expect(links[1]).toHaveAccessibleName("Talk To Me");
  expect(screen.getAllByText("Coming soon")).toHaveLength(3);
});
