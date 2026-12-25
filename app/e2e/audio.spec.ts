import { expect, test } from "@playwright/test";

// docs/contracts/content.md, Serving: the app's own host serves the clips. A
// player may ask for a part of one, and Safari insists on getting just that.
test("a recorded clip is served whole and in part", async ({ request }) => {
  const whole = await request.get("/audio/r11/vsay_10.mp4");
  expect(whole.status()).toBe(200);
  expect(whole.headers()["content-type"]).toMatch(/^(audio|video)\/mp4/);

  const part = await request.get("/audio/r11/vsay_10.mp4", {
    headers: { range: "bytes=0-99" },
  });
  expect(part.status()).toBe(206);
  expect(await part.body()).toHaveLength(100);
});
