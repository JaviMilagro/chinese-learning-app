// docs/contracts/app.md, Routes: the paths Home links to.

import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, test } from "vitest";
import { HomeTiles, type Built } from "./HomeTiles";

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

test("the orb is kept as Talk To Me opens", () => {
  const tiles = (built: Built) => (
    <MemoryRouter>
      <HomeTiles built={built} />
    </MemoryRouter>
  );
  const { container, rerender } = render(tiles({}));
  const orb = container.querySelector("[data-orb]");
  expect(orb).not.toBeNull();
  rerender(tiles({ talk: "/talk" }));
  screen.getByRole("link", { name: "Talk To Me" });
  expect(container.querySelector("[data-orb]")).toBe(orb);
});
