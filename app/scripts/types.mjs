// Writes the app's types of what it did not make, so that they are never typed
// by hand: src/lib/content-types/ from shared/schemas/, and src/lib/api-types/
// from the copy of the server's OpenAPI beside it (scripts/openapi.py). With
// --check, fails when a committed file differs from its source.

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { compile } from "json-schema-to-typescript";
import { apiTypes } from "./routes.mjs";

const schemas = new URL("../../shared/schemas/", import.meta.url);
const lib = new URL("../src/lib/", import.meta.url);

// These hold only what the others refer to: they describe no content file.
const shared = ["defs.schema.json", "test-items.schema.json"];

const names = readdirSync(schemas)
  .filter((name) => name.endsWith(".schema.json") && !shared.includes(name))
  .sort();

// One root that refers to every schema, so that a shared definition is one type.
const root = {
  type: "object",
  additionalProperties: false,
  required: names,
  properties: Object.fromEntries(names.map((name) => [name, { $ref: name }])),
};

// Prettier's defaults, so that format:check accepts the files.
const style = { printWidth: 80 };
const content = await compile(root, "ContentFiles", {
  cwd: fileURLToPath(schemas),
  bannerComment:
    "// Generated from shared/schemas/ by `npm run types`. Do not edit.",
  ignoreMinAndMaxItems: true,
  unreachableDefinitions: true,
  style,
});

const api = await apiTypes(
  readFileSync(new URL("api-types/openapi.json", lib), "utf8"),
);

// Each path written out: knip reads it as a use of the file.
const files = [
  [
    new URL("../src/lib/content-types/index.ts", import.meta.url),
    content,
    "content types differ from the schemas",
  ],
  [
    new URL("../src/lib/api-types/index.ts", import.meta.url),
    api,
    "API types differ from the server's OpenAPI",
  ],
];
for (const [target, types, stale] of files) {
  if (!process.argv.includes("--check")) writeFileSync(target, types);
  else if (readFileSync(target, "utf8").replaceAll("\r\n", "\n") !== types) {
    console.error(`The ${stale}: npm run types`);
    process.exit(1);
  }
}
