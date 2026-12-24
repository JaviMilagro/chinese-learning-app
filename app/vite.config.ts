import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    // A zone with clock changes, so that date arithmetic is tested across one.
    env: { TZ: "Europe/Madrid" },
    setupFiles: "./src/test-setup.ts",
    coverage: {
      include: ["src/**/*.{ts,tsx}"],
      // docs/code-standards.md §3: every lib/ module is fully covered.
      thresholds: {
        "src/lib/**": {
          lines: 100,
          functions: 100,
          statements: 100,
          branches: 100,
        },
      },
    },
  },
});
