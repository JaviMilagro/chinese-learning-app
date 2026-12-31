import type { RouteObject } from "react-router";
import { Build } from "./Build";
import { Bubbles } from "./GameBubbles";
import { Pairs } from "./GamePairs";
import { Games } from "./Games";
import { Hub } from "./Hub";
import { Known } from "./Known";
import { Learn } from "./Learn";
import { Quiz } from "./Quiz";
import { Review } from "./Review";
import { Tones } from "./Tones";

// Behind the sign-in and onboarding guards.
export const vocabularyRoutes: RouteObject[] = [
  { path: "/vocabulary", element: <Hub /> },
  { path: "/vocabulary/games", element: <Games /> },
  { path: "/vocabulary/games/sentences", element: <Build /> },
  { path: "/vocabulary/games/tones", element: <Tones /> },
  { path: "/vocabulary/games/bubbles", element: <Bubbles /> },
  { path: "/vocabulary/games/pairs", element: <Pairs /> },
  { path: "/vocabulary/known", element: <Known /> },
  { path: "/vocabulary/learn", element: <Learn /> },
  { path: "/vocabulary/quiz", element: <Quiz /> },
  { path: "/vocabulary/review", element: <Review /> },
];
