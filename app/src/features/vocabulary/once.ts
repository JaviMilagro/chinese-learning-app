// A double tap would go through to what comes up under it: its second click
// does nothing. Given how many clicks in a row this is.
export const once = (act: () => void) => (clicks: number) => {
  if (clicks < 2) act();
};
