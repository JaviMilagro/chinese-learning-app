// The way to sign in again from a screen the learner is signed out of.

import { useNavigate } from "react-router";
import { countUnsaved, signOut } from "./account";

export function useSignInAgain() {
  const navigate = useNavigate();
  // Signing out brings the sign-in screen. With work not yet sent, Profile does
  // it, which warns first.
  return () => {
    void countUnsaved().then((unsaved) =>
      unsaved ? navigate("/profile") : signOut(),
    );
  };
}
