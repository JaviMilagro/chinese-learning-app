// The words for numbers and durations, the same on every screen.

// A negative or unknown length, such as a clip's before it loads, is 0:00.
export function duration(seconds: number): string {
  const total = Number.isFinite(seconds) ? Math.max(0, Math.round(seconds)) : 0;
  const rest = String(total % 60).padStart(2, "0");
  return `${String(Math.floor(total / 60))}:${rest}`;
}

export function count(n: number): string {
  return n.toLocaleString("en-US");
}

export function plural(n: number, word: string): string {
  return `${count(n)} ${word}${n === 1 ? "" : "s"}`;
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// Every speed label.
export function rate(speed: number): string {
  return `${String(speed)}×`;
}
