import { expect, test } from "vitest";
import { checkBuildSettings } from "./build-settings";

test.each([
  {},
  { VITE_SIGN_IN: "", VITE_AI_PROVIDER: "" },
  { VITE_SIGN_IN: "password", VITE_AI_PROVIDER: "deepseek" },
  { VITE_SIGN_IN: " Google , EMAIL ", VITE_AI_PROVIDER: " DeepSeek " },
  { VITE_AI_PROVIDER: "anthropic" },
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
])("%s=%j stops the build and says which", (name, value) => {
  expect(() => {
    checkBuildSettings({ [name]: value });
  }).toThrow(`${name} may only`);
});
