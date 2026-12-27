import { expect, test } from "vitest";
import { routesOf } from "./routes.mjs";

const done = { responses: { 204: {}, default: {} } };
const json = (schema) => ({ content: { "application/json": { schema } } });
const only = (operation) => routesOf({ "/talk": { post: operation } })[0];

test("a route with nothing to send or read; /health is not the app's", () => {
  const paths = { "/account": { delete: done }, "/health": { get: {} } };
  expect(routesOf(paths)).toEqual([
    {
      route: "DELETE /account",
      status: 204,
      type: null,
      shape: {
        type: "object",
        additionalProperties: false,
        required: ["answer"],
        properties: { answer: { tsType: "undefined" } },
      },
    },
  ]);
});

test("parameters, a body and a JSON answer are typed", () => {
  const id = { type: "string" };
  const level = { type: "integer" };
  const body = { $ref: "#/$defs/Start" };
  const answer = { $ref: "#/$defs/Started" };
  const { shape, type, status } = only({
    parameters: [
      { in: "path", name: "id", required: true, schema: id },
      { in: "query", name: "level", schema: level },
    ],
    requestBody: { required: true, ...json(body) },
    responses: { 200: json(answer), default: {} },
  });
  expect([status, type]).toEqual([200, "application/json"]);
  expect(shape.required).toEqual(["path", "body", "answer"]);
  expect(shape.properties).toMatchObject({
    path: { required: ["id"], properties: { id } },
    query: { required: [], properties: { level } },
    body,
    answer,
  });
});

test("a body that may be left out is not required", () => {
  const { shape } = only({ ...done, requestBody: json({}) });
  expect(shape.required).toEqual(["answer"]);
});

test("an answer that is not JSON is a file", () => {
  const answer = { content: { "audio/mpeg": {} } };
  const { type, shape } = only({ responses: { 200: answer } });
  expect([type, shape.properties.answer]).toEqual([
    "audio/mpeg",
    { tsType: "Blob" },
  ]);
});

test.each([
  [
    "a parameter outside the path and the query",
    { ...done, parameters: [{ in: "header", name: "x" }] },
  ],
  [
    "a body that is not JSON",
    { ...done, requestBody: { content: { "multipart/form-data": {} } } },
  ],
  ["an answer of no one type", { responses: { 200: {} } }],
])("a route with %s stops the generator", (what, operation) => {
  expect(() => only(operation)).toThrow(`POST /talk has ${what}`);
});
