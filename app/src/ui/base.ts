// The global styles and the fonts, imported once by each page. The app serves
// the fonts itself, so it works offline and tells no one who opened it.

import "@fontsource-variable/inter";
import "@fontsource-variable/space-grotesk";
import "./base.css";

// The Chinese font's rules are long (its character ranges), so they load after
// the first screen. Until then the system's Chinese font draws.
void import("@fontsource-variable/noto-sans-sc");
