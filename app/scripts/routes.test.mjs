import { expect, test } from "vitest";
import { apiTypes, routesOf } from "./routes.mjs";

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
  const body = { $ref: "#/$defs/Start" };
  const answer = { $ref: "#/$defs/Started" };
  const { shape, type, status } = only({
    parameters: [{ in: "path", name: "id", required: true, schema: id }],
    requestBody: { required: true, ...json(body) },
    responses: { 200: json(answer), default: {} },
  });
  expect([status, type]).toEqual([200, "application/json"]);
  expect(shape.required).toEqual(["path", "body", "answer"]);
  expect(shape.properties).toMatchObject({
    path: { required: ["id"], properties: { id } },
    body,
    answer,
  });
});

test("a body that is a file is a Blob", () => {
  const schema = {
    type: "string",
    contentMediaType: "application/octet-stream",
    title: "Audio",
  };
  const content = { "audio/webm": { schema } };
  const { shape } = only({ ...done, requestBody: { required: true, content } });
  expect(shape.required).toEqual(["body", "answer"]);
  expect(shape.properties.body).toEqual({ tsType: "Blob" });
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
    "a parameter outside the path",
    { ...done, parameters: [{ in: "query", name: "x" }] },
  ],
  [
    "a parameter outside the path",
    { ...done, parameters: [{ in: "header", name: "x" }] },
  ],
  [
    "a body that is not JSON",
    { ...done, requestBody: { content: { "multipart/form-data": {} } } },
  ],
  [
    "a body that is not JSON",
    {
      ...done,
      requestBody: {
        content: {
          "multipart/form-data": {
            schema: { contentMediaType: "application/octet-stream" },
          },
        },
      },
    },
  ],
  [
    "a body that is not JSON",
    { ...done, requestBody: { content: { "text/plain": { schema: {} } } } },
  ],
  ["an answer of no one type", { responses: { 200: {} } }],
  ["not one successful answer", { responses: { 200: json({}), 202: {} } }],
  ["not one successful answer", { responses: { default: {} } }],
])("a route with %s stops the generator", (what, operation) => {
  expect(() => only(operation)).toThrow(`POST /talk has ${what}`);
});

test("a GET with a body stops the generator", () => {
  const get = { ...done, requestBody: json({}) };
  expect(() => routesOf({ "/talk": { get } })).toThrow(
    "GET /talk has a body with GET",
  );
});

test("the types hold every name, and no type of a title", async () => {
  const text = (title) => ({ type: "string", title });
  const parameter = (name, title) => ({
    in: "path",
    name,
    required: true,
    schema: text(title),
  });
  const types = await apiTypes(
    JSON.stringify({
      components: {
        schemas: {
          Code: { type: "string", enum: ["invalid"], title: "Code" },
          Line: {
            type: "object",
            title: "Line",
            required: ["inner"],
            properties: {
              inner: {
                type: "array",
                items: {
                  type: "object",
                  additionalProperties: false,
                  properties: { title: text("Heading") },
                },
              },
            },
          },
        },
      },
      paths: {
        "/t/{title}/{id}": {
          post: {
            parameters: [
              parameter("title", "Title"),
              parameter("id", "Sessionid"),
            ],
            requestBody: {
              required: true,
              ...json({ $ref: "#/components/schemas/Line" }),
            },
            responses: { 204: {} },
          },
        },
      },
    }),
  );
  expect(types).toContain(`    path: {
      title: string;
      id: string;
    };`);
  expect(types).toContain("title?: string;");
  expect(types).not.toMatch(/Sessionid|Heading/);
  // A closed object: a name the route has not is an error.
  expect(types).not.toContain("[k: string]");
  expect(types).toContain(
    `"POST /t/{title}/{id}": { status: 204, type: null },`,
  );
});
