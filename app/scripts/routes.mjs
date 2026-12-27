// The routes of the server's OpenAPI as data/api.ts calls them: path
// parameters, a body that is JSON or a file, and no answer, a JSON one or a file. Anything else
// stops the generator until the client learns it.

import { compile } from "json-schema-to-typescript";

const JSON_TYPE = "application/json";

export function routesOf(paths) {
  return (
    Object.entries(paths)
      // /health is the host's, not the app's.
      .filter(([path]) => path !== "/health")
      .flatMap(([path, operations]) =>
        Object.entries(operations).map(([method, operation]) =>
          routeOf(`${method.toUpperCase()} ${path}`, operation),
        ),
      )
  );
}

// A closed object, every property of which is there unless `required` says
// otherwise.
const object = (properties, required = Object.keys(properties)) => ({
  type: "object",
  additionalProperties: false,
  required,
  properties,
});

// A body that is one file, sent as it is: a Blob. Not a form, which the client
// does not write.
function fileOf(content) {
  const types = Object.entries(content);
  const bytes = types.every(
    ([type, media]) =>
      !type.startsWith("multipart/") &&
      media.schema?.contentMediaType === "application/octet-stream",
  );
  return types.length > 0 && bytes ? { tsType: "Blob" } : undefined;
}

// `type` is the media type of the answer, or null without one, and `shape` the
// JSON Schema of what the call takes and gives.
function routeOf(route, operation) {
  const unknown = (what) =>
    new Error(`${route} has ${what}: data/api.ts cannot carry it yet`);
  const properties = {};
  const required = [];
  const add = (name, schema, needed) => {
    properties[name] = schema;
    if (needed) required.push(name);
  };

  const parameters = operation.parameters ?? [];
  if (parameters.some((p) => p.in !== "path"))
    throw unknown("a parameter outside the path");
  if (parameters.length > 0)
    add(
      "path",
      object(Object.fromEntries(parameters.map((p) => [p.name, p.schema]))),
      true,
    );

  const body = operation.requestBody;
  if (body) {
    // A browser refuses to send one.
    if (route.startsWith("GET ")) throw unknown("a body with GET");
    const schema =
      body.content?.[JSON_TYPE]?.schema ?? fileOf(body.content ?? {});
    if (!schema) throw unknown("a body that is not JSON");
    add("body", schema, body.required === true);
  }

  const successes = Object.keys(operation.responses).filter((s) =>
    s.startsWith("2"),
  );
  if (successes.length !== 1) throw unknown("not one successful answer");
  const [status] = successes;
  const content = Object.entries(operation.responses[status].content ?? {});
  if (status !== "204" && content.length !== 1)
    throw unknown("an answer of no one type");
  const [type = null, media] = content[0] ?? [];
  const answer =
    type === null
      ? { tsType: "undefined" }
      : type === JSON_TYPE
        ? media.schema
        : { tsType: "Blob" };
  add("answer", answer, true);

  return {
    route,
    status: Number(status),
    type,
    shape: object(properties, required),
  };
}

// The app's types of the server's OpenAPI, given as its text.
export async function apiTypes(source) {
  const openapi = JSON.parse(
    source.replaceAll("#/components/schemas/", "#/$defs/"),
  );
  const schemasOfApi = openapi.components.schemas;

  const routes = routesOf(openapi.paths);
  // A schema's own title, which is a text: a field or a parameter of that name is
  // a schema.
  const unname = (schema) => {
    if (typeof schema.title === "string") delete schema.title;
  };
  // Each model closed, and no type for each field's title.
  const titles = (schema) => {
    for (const value of Object.values(schema))
      if (value && typeof value === "object") titles(value);
    if (schema.type !== "object") unname(schema);
  };
  for (const schema of Object.values(schemasOfApi)) {
    Object.values(schema.properties ?? {}).forEach(titles);
    schema.additionalProperties = false;
  }
  // What a route says of itself is no model: none of it gets a name of its own.
  const untitled = (schema) => {
    for (const value of Object.values(schema))
      if (value && typeof value === "object") untitled(value);
    unname(schema);
  };
  routes.forEach(({ shape }) => untitled(shape));
  const models = Object.keys(schemasOfApi);
  const modelTypes = await compile(
    {
      ...object({
        Models: {
          title: "Models",
          ...object(
            Object.fromEntries(
              models.map((name) => [name, { $ref: `#/$defs/${name}` }]),
            ),
          ),
        },
        // What each call takes and gives.
        Routes: {
          title: "Routes",
          ...object(Object.fromEntries(routes.map((r) => [r.route, r.shape]))),
        },
      }),
      $defs: schemasOfApi,
    },
    "Api",
    {
      bannerComment:
        "// Generated from openapi.json by `npm run types`. Do not edit.",
      style: { printWidth: 80 },
    },
  );
  return `${modelTypes}
// The status of each route's answer when all went well, and its media type.
export const ROUTES = {
${routes
  .map(
    ({ route, status, type }) =>
      `  "${route}": { status: ${status}, type: ${JSON.stringify(type)} },`,
  )
  .join("\n")}
} as const;

export const CODES: readonly string[] = [
${schemasOfApi.Code.enum.map((code) => `  "${code}",`).join("\n")}
];
`;
}
