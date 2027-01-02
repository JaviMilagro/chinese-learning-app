import comments from "@eslint-community/eslint-plugin-eslint-comments/configs";
import js from "@eslint/js";
import { createTypeScriptImportResolver } from "eslint-import-resolver-typescript";
import { importX } from "eslint-plugin-import-x";
import jsxA11y from "eslint-plugin-jsx-a11y";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import { existsSync, readdirSync } from "node:fs";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

const [, labelOptions] =
  jsxA11y.flatConfigs.recommended.rules[
    "jsx-a11y/control-has-associated-label"
  ];

const featuresDir = `${import.meta.dirname}/src/features`;
const features = existsSync(featuresDir) ? readdirSync(featuresDir) : [];

// docs/code-standards.md §2: imports point one way.
// Each folder lists what it may import; the rest of src/ is forbidden. Paths are
// matched after resolving, so dynamic import() and any relative spelling count.
const only = (folder, allowed, message) => ({
  target: `./src/${folder}`,
  from: "./src",
  except: [folder, ...allowed].map((name) => `./${name}`),
  message,
});

const zones = [
  only("lib", [], "lib/ imports nothing else from the app."),
  only("ui", ["lib"], "ui/ imports only from lib/."),
  {
    target: "./src/ui",
    from: "../data",
    message: "ui/ imports only from lib/.",
  },
  only("data", ["lib"], "data/ imports only from lib/."),
  ...features.map((name) =>
    only(
      `features/${name}`,
      ["ui", "lib", "data"],
      "A feature imports only itself, ui/, lib/ and data/.",
    ),
  ),
];

export default defineConfig(
  globalIgnores(["coverage", "dist", "test-results"]),
  js.configs.recommended,
  comments.recommended,
  {
    rules: { "@eslint-community/eslint-comments/require-description": "error" },
  },
  {
    files: ["src/**/*.{js,jsx,mjs,cjs,mts,cts}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        { selector: "Program", message: "Only .ts and .tsx belong in src/." },
      ],
    },
  },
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
      // Without these, import-x does not parse .ts files and finds no cycles.
      ...importX.flatConfigs.typescript.settings,
      "import-x/resolver-next": [createTypeScriptImportResolver()],
    },
    rules: {
      // Vite builds in every VITE_ variable when env is read any other way.
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "MemberExpression[property.name='env'][object.type='MetaProperty']:not(MemberExpression[computed=false] > MemberExpression)",
          message: "Read import.meta.env by a variable's full name.",
        },
        {
          selector:
            "MemberExpression[computed=true] > MemberExpression[property.name='env'][object.type='MetaProperty']",
          message: "Read import.meta.env by a variable's full name.",
        },
      ],
      "import/no-cycle": "error",
      "import/no-restricted-paths": [
        "error",
        { basePath: import.meta.dirname, zones },
      ],
      // The preset's ignore lists stay: component tests check those controls.
      // depth finds a label nested inside a button.
      "jsx-a11y/control-has-associated-label": [
        "error",
        { ...labelOptions, depth: 5 },
      ],
      "react/button-has-type": "error",
      "react-hooks/exhaustive-deps": "error",
    },
  },
  // docs/contracts/app.md: only data/ talks to Supabase.
  {
    files: ["src/**/*.{ts,tsx}"],
    // main.tsx makes the app's one client and hands it to data/.
    ignores: ["src/data/**", "src/main.tsx", "src/**/*.test.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@supabase/supabase-js",
              message: "Only data/ talks to Supabase.",
            },
          ],
          patterns: [
            {
              group: ["**/data/learner"],
              importNames: ["currentClient"],
              message: "Only data/ talks to Supabase.",
            },
            {
              group: ["**/data/supabase"],
              importNames: ["createSupabase"],
              message: "Only data/ talks to Supabase.",
            },
          ],
        },
      ],
    },
  },
  // Not in tsconfig.json, or the app could use its names.
  {
    files: ["sw/globals.d.ts"],
    languageOptions: {
      parserOptions: { projectService: false, project: "./tsconfig.sw.json" },
    },
  },
  {
    files: ["**/*.{js,mjs}"],
    ignores: ["sw/**", "functions/**"],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["functions/**/*.js"],
    languageOptions: { globals: globals.serviceworker },
  },
  // The build puts VERSION, ENTRY, FILES and more above the worker's code (sw/build.ts).
  {
    files: ["sw/*.js"],
    languageOptions: {
      globals: {
        ...globals.serviceworker,
        VERSION: "readonly",
        CLIPS: "readonly",
        IMAGES: "readonly",
        ENTRY: "readonly",
        FILES: "readonly",
        CLIP_LIMIT_MS: "readonly",
        CLIP_TYPE: "readonly",
        IMAGE_TYPE: "readonly",
        UPDATE_MESSAGE: "readonly",
        GIVE_UP_MESSAGE: "readonly",
        STARTED_MESSAGE: "readonly",
        TAKE_OVER_WITHIN_MS: "readonly",
      },
    },
  },
  // And sw/range.js.
  {
    files: ["sw/worker.js"],
    languageOptions: { globals: { span: "readonly", part: "readonly" } },
  },
);
