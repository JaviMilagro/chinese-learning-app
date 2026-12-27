import { expect, test } from "vitest";

// Hanzi Writer takes one clock from the other (test-setup.ts).
test("a frame's time is told by the clock of performance.now", async () => {
  const apart = await new Promise<number>((resolve) => {
    requestAnimationFrame((time) => {
      resolve(Math.abs(performance.now() - time));
    });
  });
  expect(apart).toBeLessThan(50);
});
