// The two notes at the end of a game's round, made here: there is no file. An
// iPhone on silent does not play them.

const NOTES_HZ = [659.25, 987.77];
const NOTE_S = 0.35;
const APART_S = 0.14;
const LOUD = 0.12;

let context: AudioContext | undefined;

// Call it from a tap, or the browser keeps it silent. It never fails: a browser
// without sound of this kind stays quiet.
export function chime(): void {
  try {
    context ??= new AudioContext();
    void context.resume().catch(() => undefined);
    const start = context.currentTime;
    for (const [i, frequency] of NOTES_HZ.entries()) {
      const at = start + i * APART_S;
      const note = context.createOscillator();
      const gain = context.createGain();
      note.frequency.value = frequency;
      gain.gain.setValueAtTime(LOUD, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + NOTE_S);
      note.connect(gain).connect(context.destination);
      note.start(at);
      note.stop(at + NOTE_S);
    }
  } catch {
    // The end of a round is on the screen.
  }
}
