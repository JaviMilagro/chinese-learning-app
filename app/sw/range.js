// A part of a file, for the worker (sw/build.ts puts this above its code) and
// for the Function that serves clips on Cloudflare Pages
// (functions/audio/[[path]].js): the two answer a Range the same way.

// A player asks for a part of a clip, and Safari insists on getting just that:
// the answer's status and headers, and which bytes of the file it holds.
/**
 * @param {number} size
 * @param {string} type
 * @param {string | null} range
 * @public The worker has it by name (sw/build.ts puts this file above it).
 */
export function span(size, type, range) {
  /** @type {Record<string, string>} */
  const headers = { "content-type": type, "accept-ranges": "bytes" };
  const [, from, to] = /^bytes=(\d*)-(\d*)$/.exec(range ?? "") ?? [];
  let status = 200;
  let start = 0;
  let end = size - 1;
  if (from || to) {
    // "bytes=-500" is the last 500.
    start = from ? Number(from) : Math.max(0, size - Number(to));
    if (from && to) end = Math.min(Number(to), end);
    status = start > end ? 416 : 206;
    headers["content-range"] =
      status === 416 ? `bytes */${size}` : `bytes ${start}-${end}/${size}`;
  }
  headers["content-length"] = String(status === 416 ? 0 : end - start + 1);
  return { init: { status, headers }, start, end };
}

// The answer with a file that is all here.
/**
 * @param {ArrayBuffer} body
 * @param {string} type
 * @param {string | null} range
 */
export function part(body, type, range) {
  const { init, start, end } = span(body.byteLength, type, range);
  if (init.status === 416) return new Response(null, init);
  return new Response(
    init.status === 206 ? body.slice(start, end + 1) : body,
    init,
  );
}
