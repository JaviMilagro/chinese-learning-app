import js from "@eslint/js";
import { createTypeScriptImportResolver } from "eslint-import-resolver-typescript";
import { importX } from "eslint-plugin-import-x";
import jsxA11y from "eslint-plugin-jsx-a11y";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

// docs/code-standards.md §2: imports point one way.
const features = [
  "account",
  "listening",
  "mock",
  "speaking",
  "talk",
  "testme",
  "vocabulary",
  "writing",
];

const forbid = (files, folders, message) => ({
  files,
  rules: {
    "no-restricted-imports": [
      "error",
      { patterns: [{ regex: `(^|/)(${folders.join("|")})(/|$)`, message }] },
    ],
  },
});

export default defineConfig(
  globalIgnores(["coverage", "dist"]),
  js.configs.recommended,
  {
    files: ["**/*.{ts,tsx}"],
    extends: [
      tseslint.configs.strictTypeChecked,
      reactHooks.configs.flat.recommended,
      jsxA11y.flatConfigs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: { import: importX, react },
    settings: {
      "import-x/resolver-next": [createTypeScriptImportResolver()],
    },
    rules: {
      "import/no-cycle": "error",
      "react/button-has-type": "error",
      "react-hooks/exhaustive-deps": "error",
      "@typescript-eslint/ban-ts-comment": [
        "error",
        { "ts-ignore": true, "ts-expect-error": "allow-with-description" },
      ],
    },
  },
  { files: ["**/*.js"], languageOptions: { globals: globals.node } },
  forbid(
    ["src/lib/**"],
    ["data", "features", "ui", "routes", "App", "main"],
    "lib/ imports nothing from the app.",
  ),
  forbid(
    ["src/ui/**", "src/data/**"],
    ["features"],
    "Only routes.tsx imports from features/.",
  ),
  features.map((name) =>
    forbid(
      [`src/features/${name}/**`],
      features.filter((other) => other !== name),
      "One feature never imports from another. Move shared code to ui/ or lib/.",
    ),
  ),
);
