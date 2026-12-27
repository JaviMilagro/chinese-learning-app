// Recordings and pictures that have to be on the device before they are needed,
// as a mock's are (docs/contracts/content.md, Serving). The service worker keeps
// each from its first use (docs/contracts/app.md, Offline start).

import { audioUrl } from "./audio";
import { CLIP_LIMIT_MS } from "./config";

// The browser keeps only a few connections to one host.
const AT_ONCE = 4;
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
  if (!registration || registration.active?.state === "activated") return false;
  await Promise.race([
    new Promise((done) => {
      serviceWorker.addEventListener("controllerchange", done, { once: true });
    }),
    wait(IN_CHARGE_WITHIN_MS),
  ]);
  return held();
}

async function fetchFile(url: string) {
  let response: Response;
  try {
    const signal = AbortSignal.timeout(CLIP_LIMIT_MS);
    response = await fetch(url, { signal });
    // To its end, or it is not kept.
    await response.blob();
  } catch (error) {
    throw new MediaError("not-fetched", `${url}: ${String(error)}`);
  }
  // A server sends the app's page for a file it does not have.
  if (!response.ok || response.headers.get("content-type")?.includes("html"))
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
