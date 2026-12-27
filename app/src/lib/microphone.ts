// What keeps the microphone from being used, and what the learner is told of it,
// for Talk To Me and HSK Speaking.

export type MicTrouble = "denied" | "none" | "busy" | "unsupported";

export const MIC_SAID: Record<MicTrouble, string> = {
  denied:
    "Microphone access is off. Allow it for this site in your browser, then try again.",
  none: "No microphone was found. Connect one, then try again.",
  busy: "The microphone is busy. End your call or close the app that uses it, then try again.",
  unsupported: "This browser cannot record. Try another browser.",
};

// What a refused getUserMedia() comes to.
export function refusal(error: unknown): MicTrouble {
  const name = (error as DOMException).name;
  if (name === "NotAllowedError" || name === "SecurityError") return "denied";
  return name === "NotReadableError" || name === "AbortError" ? "busy" : "none";
}
