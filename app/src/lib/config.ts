// Product constants that are not about levels.

export const transcriptRetentionDays = 7;

// Must equal content_max_level() in the database.
export const CONTENT_MAX_LEVEL = 3;

// The daily goal of new words (docs/vocabulary.md 5.1).
export const DAILY_WORDS = 5;

// How long a recorded clip may take to arrive before it is given up, in ms
// (docs/contracts/app.md, Recorded audio). The page and the service worker,
// which the build tells (sw/build.ts), both keep to it.
export const CLIP_LIMIT_MS = 30_000;

// What the page tells a waiting service worker when the learner taps Update
// (docs/contracts/app.md, A new version). The build tells the worker
// (sw/build.ts).
export const UPDATE_MESSAGE = "update";

// What a server may call a recording or a picture. Anything else in its place,
// such as the app's page, is not the file. The page and the service worker both
// keep to it, as to CLIP_LIMIT_MS.
export const CLIP_TYPE = /^(audio|video|application\/octet)/;
export const IMAGE_TYPE = /^image\//;
