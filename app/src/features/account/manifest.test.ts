// @vitest-environment node
// docs/account.md §2.2: what the home screen is given, and that the app's own
// files are all there.

import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { colors } from "../../lib/theme";

const manifest = JSON.parse(
  readFileSync("public/manifest.webmanifest", "utf8"),
) as Record<string, string> & {
  icons: { src: string; sizes: string; purpose?: string }[];
};
const page = readFileSync("index.html", "utf8");

// A PNG says its size at bytes 16 to 23.
const sizeOf = (path: string) => {
  const file = readFileSync(`public${path}`);
  return `${String(file.readUInt32BE(16))}x${String(file.readUInt32BE(20))}`;
};

test("the manifest names the app and icons of the sizes it says", () => {
  expect(manifest).toMatchObject({
    name: "Learn Chinese",
    short_name: "Chinese",
    start_url: "/",
    display: "standalone",
    theme_color: colors.page,
    background_color: colors.page,
  });
  expect(manifest.icons.map(({ sizes, purpose }) => [sizes, purpose])).toEqual([
    ["192x192", undefined],
    ["512x512", undefined],
    ["512x512", "maskable"],
  ]);
  for (const { src, sizes } of manifest.icons) expect(sizeOf(src)).toBe(sizes);
});

test("every file the page links for the home screen and the tab exists", () => {
  const linked = [...page.matchAll(/href="(\/[^"]+)"/g)].map(
    ([, path = ""]) => path,
  );
  expect(linked).toHaveLength(4);
  for (const path of linked) expect(existsSync(`public${path}`)).toBe(true);
  expect(sizeOf("/icons/apple-touch-icon.png")).toBe("180x180");
  expect(page).toContain(`content="${colors.page}"`);
});
