// Recordings and pictures that have to be on the device before they are needed,
// as a mock's are (docs/contracts/content.md, Serving). The service worker keeps
// each from its first use (docs/contracts/app.md, Offline start).

import { AT_ONCE, audioUrl, fetchWhole, prefetchFiles } from "./audio";
import { CLIP_TYPE, IMAGE_TYPE } from "./config";

// The worker writes a file just after it has passed it on.
export const KEPT_WITHIN_MS = 10_000;
const LOOK_EVERY_MS = 100;
// How long a worker still being installed, on a first visit, is waited for.
export const IN_CHARGE_WITHIN_MS = 15_000;

// Why not everything was stored. "cannot-keep": this page stores nothing, or no
// more, though it may well reach the files with a connection. "not-fetched": a
// file did not come, and asking again may bring it.
export class MediaError extends Error {
  override readonly name = "MediaError";
  constructor(
    readonly reason: "cannot-keep" | "not-fetched",
    message: string,
  ) {
    super(message);
  }
}

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

// The address of a picture, from its path in the content files.
export const imageUrl = (path: string) => `/images/${path}`;

// A session's pictures, fetched ahead as `prefetchClips` does its clips.
export const prefetchImages = (paths: readonly (string | null | undefined)[]) =>
  prefetchFiles(paths.flatMap((path) => (path ? [imageUrl(path)] : [])));

const kept = async (url: string) =>
  (await caches.match(url, { ignoreVary: true })) !== undefined;

// Whether a worker answers for this page, after waiting for one on its way.
async function inCharge(): Promise<boolean> {
  // Absent where the browser has no service workers.
  const { serviceWorker } = navigator as Partial<Navigator>;
  if (!serviceWorker) return false;
  const held = () => serviceWorker.controller !== null;
  if (held()) return true;
  const registration = await serviceWorker.getRegistration();
  // None, or one long running that does not hold this page, as after a hard
  // reload: none is coming.
  // It may have taken the page meanwhile, so that is looked at again.
  if (!registration || registration.active?.state === "activated")
    return held();
  await Promise.race([
    new Promise((done) => {
      serviceWorker.addEventListener("controllerchange", done, { once: true });
    }),
    wait(IN_CHARGE_WITHIN_MS),
  ]);
  return held();
}

// Those of the clips that are on the device, so that they play with no
// connection.
export async function clipsKept(
  paths: readonly string[],
): Promise<Set<string>> {
  // Absent where the page is not secure.
  if (!("caches" in globalThis)) return new Set();
  const found = await Promise.all(
    paths.map(async (path) => ((await kept(audioUrl(path))) ? [path] : [])),
  );
  return new Set(found.flat());
}

// As the worker judges an answer: what it would not keep was not fetched.
async function fetchFile(url: string) {
  const { response, body } = await fetchWhole(url).catch((error: unknown) => {
    throw new MediaError("not-fetched", `${url}: ${String(error)}`);
  });
  const type = url.startsWith("/audio/") ? CLIP_TYPE : IMAGE_TYPE;
  if (
    response.status !== 200 ||
    body.size === 0 ||
    !type.test(response.headers.get("content-type") ?? "")
  )
    throw new MediaError("not-fetched", `${url} is not there`);
}

async function keep(url: string) {
  if (await kept(url)) return;
  await fetchFile(url);
  const until = Date.now() + KEPT_WITHIN_MS;
  while (!(await kept(url))) {
    if (Date.now() >= until)
      throw new MediaError("cannot-keep", `${url} could not be stored`);
    await wait(LOOK_EVERY_MS);
  }
}

// Stores every file, whatever the data saver says, and rejects with a
// MediaError unless all are stored. Takes the paths of the content files.
export async function downloadMedia(
  media: { audio: string[]; images: string[] },
  onProgress?: (done: number, total: number) => void,
): Promise<void> {
  const urls = [
    ...new Set([...media.audio.map(audioUrl), ...media.images.map(imageUrl)]),
  ];
  if (urls.length === 0) return;
  if (!(await inCharge()))
    throw new MediaError("cannot-keep", "nothing answers for this page");
  const left = [...urls];
  const failures: unknown[] = [];
  let done = 0;
  const work = async () => {
    for (let url = left.shift(); url; url = left.shift()) {
      if (failures.length > 0) return;
      try {
        await keep(url);
      } catch (error) {
        failures.push(error);
        return;
      }
      onProgress?.(++done, urls.length);
    }
  };
  // All of them are waited for, so nothing is told once this has ended.
  await Promise.all(Array.from({ length: AT_ONCE }, work));
  const [failure] = failures;
  if (failure === undefined) return;
  // What else fails is the device's own store.
  throw failure instanceof MediaError
    ? failure
    : new MediaError("cannot-keep", "the device's store failed");
}
