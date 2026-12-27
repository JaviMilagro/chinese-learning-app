// A talk begins only after a tap on Start or on a topic in this page load: a
// reload, a bookmark or a typed address asks for no microphone and books no
// time (docs/talk-to-me.md §8).

let tapped = false;

export const tapTalk = () => {
  tapped = true;
};
export const forgetTap = () => {
  tapped = false;
};
export const wasTapped = () => tapped;
