// Writes src/lib/content-types/index.ts from shared/schemas/, so that the app's
// types of the content files are never typed by hand. With --check, fails when
// the committed file differs from the schemas.

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { compile } from "json-schema-to-typescript";

const schemas = new URL("../../shared/schemas/", import.meta.url);
const target = new URL("../src/lib/content-types/index.ts", import.meta.url);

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

const types = await compile(root, "ContentFiles", {
  cwd: fileURLToPath(schemas),
  bannerComment:
    "// Generated from shared/schemas/ by `npm run types`. Do not edit.",
  ignoreMinAndMaxItems: true,
  unreachableDefinitions: true,
  // Prettier's defaults, so that format:check accepts the file.
  style: { printWidth: 80 },
});

if (process.argv.includes("--check")) {
  const committed = readFileSync(target, "utf8").replaceAll("\r\n", "\n");
  if (committed !== types) {
    console.error("The content types differ from the schemas: npm run types");
    process.exit(1);
  }
} else writeFileSync(target, types);
