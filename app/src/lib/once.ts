// For a button that appears where another was: it takes no second tap of a
// double tap.
export const once = (act: () => void) => (clicks: number) => {
  if (clicks <= 1) act();
};
