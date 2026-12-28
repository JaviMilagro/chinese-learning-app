// Whether the call still reaches 小雅 (docs/talk-to-me.md §8). ElevenLabs sends
// a "ping" (client_events in server/talk_agent/agent.json) every 1.7 s or so, so
// what stops arriving tells a cut that neither the browser nor LiveKit has
// noticed yet. In a real talk (28 Dec 2026) one came every 1.7 s, muted or not.
// Her first line came too soon there to tell whether they start before a slow
// one, so the silence counts only once a ping has been heard.

// "away": nothing gets through, for the moment. "lost": not for a while.
export type Link = "here" | "away" | "lost";

// What of LiveKit's room is listened to.
export interface Room {
  // With the reason of a "disconnected", the bytes of a "dataReceived", and
  // those of "activeSpeakersChanged".
  on: (event: string, heard: (given?: unknown) => void) => void;
}

// Without a word from the service: as good as cut.
const HUSH_MS = 4000;
// Without a connection: said to be lost, then over.
const LOST_MS = 10_000;
const OVER_MS = 20_000;

export function watchLink(
  room: Room | undefined,
  say: (link: Link) => void,
  over: () => void,
) {
  let hush: number | undefined;
  let lost: number | undefined;
  let end: number | undefined;
  let down = false;
  // Whether its ping has been heard at all: only then does its silence count.
  let pinged = false;
  let stopped = false;
  const clear = () => {
    window.clearTimeout(hush);
    window.clearTimeout(lost);
    window.clearTimeout(end);
  };
  // For as long as it has been gone already.
  const away = (gone = 0) => {
    if (stopped || down) return;
    down = true;
    say("away");
    lost = window.setTimeout(() => {
      say("lost");
    }, LOST_MS - gone);
    end = window.setTimeout(over, OVER_MS - gone);
  };
  const here = () => {
    if (stopped) return;
    clear();
    if (pinged)
      hush = window.setTimeout(() => {
        away(HUSH_MS);
      }, HUSH_MS);
    if (!down) return;
    down = false;
    say("here");
  };
  const offline = () => {
    away();
  };
  // A network is not yet the service: where it can be heard, it is waited for.
  const online = () => {
    if (!pinged) here();
  };
  addEventListener("offline", offline);
  addEventListener("online", online);
  room?.on("dataReceived", (data) => {
    pinged ||= new TextDecoder().decode(data as Uint8Array).includes('"ping"');
    here();
  });
  room?.on("reconnecting", offline);
  room?.on("signalReconnecting", offline);
  room?.on("reconnected", here);
  return () => {
    stopped = true;
    clear();
    removeEventListener("offline", offline);
    removeEventListener("online", online);
  };
}
