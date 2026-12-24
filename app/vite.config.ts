import react from "@vitejs/plugin-react";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

// The publishable key is shipped to the browser, so a secret one must stop the
// build and the development server. The message never holds the key.
function refuseSecretKey(key: string) {
  const payload = key.split(".")[1];
  let role: unknown = "anon";
  if (payload)
    try {
      role = (
        JSON.parse(Buffer.from(payload, "base64url").toString()) as {
          role?: unknown;
        }
      ).role;
    } catch {
      role = undefined;
    }
  if (key.startsWith("sb_secret_") || role !== "anon")
    throw new Error(
      "VITE_SUPABASE_PUBLISHABLE_KEY in app/.env is a secret key. " +
        "Use the publishable (anon) key.",
    );
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, "VITE_");
  refuseSecretKey(env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "");
  return {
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
  };
});
