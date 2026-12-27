// The routes of the server's OpenAPI as data/api.ts calls them: path and query
// parameters, a JSON body, and no answer, a JSON one or a file. Anything else
// stops the generator until the client learns it.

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

  for (const place of ["path", "query"]) {
    const found = (operation.parameters ?? []).filter((p) => p.in === place);
    if (found.length === 0) continue;
    const needed = found.filter((p) => p.required).map((p) => p.name);
    add(
      place,
      {
        type: "object",
        additionalProperties: false,
        required: needed,
        properties: Object.fromEntries(found.map((p) => [p.name, p.schema])),
      },
      needed.length > 0,
    );
  }
  if (operation.parameters?.some((p) => p.in !== "path" && p.in !== "query"))
    throw unknown("a parameter outside the path and the query");

  const body = operation.requestBody;
  if (body) {
    const schema = body.content?.[JSON_TYPE]?.schema;
    if (!schema) throw unknown("a body that is not JSON");
    add("body", schema, body.required === true);
  }

  const status = Object.keys(operation.responses).find((s) =>
    s.startsWith("2"),
  );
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
    shape: {
      type: "object",
      additionalProperties: false,
      required,
      properties,
    },
  };
}
