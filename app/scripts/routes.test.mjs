import { expect, test } from "vitest";
import { routesOf } from "./routes.mjs";

const done = { responses: { 204: {}, default: {} } };

test("a route with nothing to send or read is typed; /health is not the app's", () => {
  const paths = { "/account": { delete: done }, "/health": { get: {} } };
  expect(routesOf(paths)).toEqual([{ route: "DELETE /account", status: 204 }]);
});

test.each([
  ["parameters", { ...done, parameters: [{ in: "query", name: "level" }] }],
  ["a body", { ...done, requestBody: {} }],
  ["an answer to read", { responses: { 200: {} } }],
])("a route with %s stops the generator", (what, operation) => {
  expect(() => routesOf({ "/talk": { post: operation } })).toThrow(
    `POST /talk has ${what}`,
  );
});
