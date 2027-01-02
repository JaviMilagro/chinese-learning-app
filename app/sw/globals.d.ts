// What the build writes above the worker's code (sw/build.ts).
declare const VERSION: string;
// And sw/range.js, which it puts there too.
declare const span: typeof import("./range.js").span;
declare const part: typeof import("./range.js").part;
declare const CLIPS: string;
declare const IMAGES: string;
declare const ENTRY: string;
declare const FILES: string[];
declare const CLIP_LIMIT_MS: number;
declare const CLIP_TYPE: RegExp;
declare const IMAGE_TYPE: RegExp;
declare const UPDATE_MESSAGE: string;
declare const GIVE_UP_MESSAGE: string;
declare const STARTED_MESSAGE: string;
declare const TAKE_OVER_WITHIN_MS: number;
