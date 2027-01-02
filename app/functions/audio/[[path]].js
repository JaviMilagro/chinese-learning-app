// Cloudflare Pages Function for /audio/ (docs/publishing.md). Pages answers a
// Range request with the whole file, and an iPhone then plays nothing until the
// service worker is in charge: this cuts the part asked for.

import { part } from "../../sw/range.js";

// _headers does not reach what a Function answers: these are its lines that
// matter for a clip (host/pages.ts).
const HEADERS = {
  "content-security-policy": "frame-ancestors 'none'",
  "x-frame-options": "DENY",
  "referrer-policy": "no-referrer",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex, nofollow",
};

/**
 * @param {Response} response
 * @param {BodyInit | null} [body]
 * @param {number} [status]
 */
function guarded(response, body = response.body, status = response.status) {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(HEADERS)) headers.set(name, value);
  return new Response(body, { status, headers });
}

/** @param {{ request: Request, env: { ASSETS: { fetch: typeof fetch } } }} context */
export async function onRequestGet({ request, env }) {
  const range = request.headers.get("range");
  if (!range) return guarded(await env.ASSETS.fetch(request));
  // The whole file: one that says "not changed" would leave nothing to cut.
  const headers = new Headers(request.headers);
  for (const name of ["range", "if-none-match", "if-modified-since"])
    headers.delete(name);
  const file = await env.ASSETS.fetch(new Request(request, { headers }));
  // A missing file stays the 404 it is.
  if (file.status !== 200) return guarded(file);
  const cut = part(
    await file.arrayBuffer(),
    file.headers.get("content-type") ?? "",
    range,
  );
  const answer = guarded(file, cut.body, cut.status);
  for (const [name, value] of cut.headers) answer.headers.set(name, value);
  return answer;
}
