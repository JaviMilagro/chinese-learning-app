// @vitest-environment node
import { afterEach, expect, test, vi } from "vitest";
import config from "../vite.config";

afterEach(() => {
  vi.unstubAllEnvs();
});

const jwt = (role: string) =>
  `x.${Buffer.from(JSON.stringify({ role })).toString("base64url")}.y`;
const build = (key: string) => {
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", key);
  return () =>
    (config as (env: { mode: string; command: string }) => unknown)({
      mode: "production",
      command: "build",
    });
};

// docs/architecture.md: no secret is ever in the app.
test.each([
  "sb_secret_FAKE",
  jwt("service_role"),
  jwt("authenticated"),
  "x.not-json.y",
])("the build and the server stop for %j", (key) => {
  expect(build(key)).toThrow("is a secret key");
  expect(build(key)).not.toThrow(key);
});

test.each(["", "sb_publishable_FAKE", jwt("anon")])("%j is allowed", (key) => {
  expect(build(key)).not.toThrow();
});
