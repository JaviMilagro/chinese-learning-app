// @vitest-environment node
import { afterEach, expect, test, vi } from "vitest";
import config from "../../vite.config";
import { checkBuildSettings } from "./build-settings";

afterEach(() => {
  vi.unstubAllEnvs();
});

test.each([
  {},
  { VITE_SIGN_IN: "", VITE_AI_PROVIDER: "" },
  { VITE_SIGN_IN: "password", VITE_AI_PROVIDER: "deepseek" },
  { VITE_SIGN_IN: " Google , EMAIL ", VITE_AI_PROVIDER: " DeepSeek " },
  { VITE_AI_PROVIDER: "anthropic" },
  { VITE_SERVER_SLEEPS: " True " },
])("%j builds", (env) => {
  expect(() => {
    checkBuildSettings(env);
  }).not.toThrow();
});

test.each([
  ["VITE_SIGN_IN", '"password"'],
  ["VITE_SIGN_IN", "pasword"],
  ["VITE_SIGN_IN", "password,"],
  ["VITE_SIGN_IN", " "],
  ["VITE_AI_PROVIDER", "deep seek"],
  ["VITE_AI_PROVIDER", "openai"],
  ["VITE_SERVER_SLEEPS", "yes"],
  ["VITE_SERVER_SLEEPS", "false"],
])("%s=%j stops the build and says which", (name, value) => {
  expect(() => {
    checkBuildSettings({ [name]: value });
  }).toThrow(`${name} may only`);
});

test.each(["VITE_SIGN_IN", "VITE_AI_PROVIDER", "VITE_SERVER_SLEEPS"])(
  "vite.config.ts refuses a bad %s",
  (name) => {
    vi.stubEnv(name, "mistyped");
    const load = config as (env: { mode: string; command: string }) => unknown;
    expect(() => load({ mode: "production", command: "build" })).toThrow(
      `${name} may only`,
    );
  },
);
