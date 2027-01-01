// Cloudflare Pages Function for /audio/ (docs/publishing.md). Pages answers a
// Range request with the whole file, and an iPhone then plays nothing until the
// service worker is in charge: this cuts the part asked for.

import { part } from "../../sw/range.js";

/** @param {{ request: Request, env: { ASSETS: { fetch: typeof fetch } } }} context */
export async function onRequestGet({ request, env }) {
  const range = request.headers.get("range");
  if (!range) return env.ASSETS.fetch(request);
  // The whole file: one that says "not changed" would leave nothing to cut.
  const headers = new Headers(request.headers);
  for (const name of ["range", "if-none-match", "if-modified-since"])
    headers.delete(name);
  const file = await env.ASSETS.fetch(new Request(request, { headers }));
  // A missing file stays the 404 it is.
  if (file.status !== 200) return file;
  const cut = part(
    await file.arrayBuffer(),
    file.headers.get("content-type") ?? "",
    range,
  );
  const answer = new Headers(file.headers);
  for (const [name, value] of cut.headers) answer.set(name, value);
  return new Response(cut.body, { status: cut.status, headers: answer });
}
