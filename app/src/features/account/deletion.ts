// Removing the account (docs/account.md §3.4 and §8).

import { api, ApiError } from "../../data/api";
import { signOut } from "../../data/account";
import {
  currentUserId,
  noteDeletionAsked,
  noteDeletionUnanswered,
  sayFarewell,
  wipeLearner,
} from "../../data/learner";

export async function deleteAccount(): Promise<void> {
  const asked = currentUserId();
  if (asked === null) throw new ApiError("not_signed_in");
  noteDeletionAsked(asked);
  try {
    await api.deleteAccount();
  } catch (error) {
    noteDeletionUnanswered(asked);
    throw error;
  }
  // Another may have signed in meanwhile: they stay, and are told nothing.
  const now = currentUserId();
  if (now === null || now === asked) sayFarewell("deleted");
  // Removes what the device kept of the account asked about, and nothing else.
  if (now === asked) await signOut();
  else await wipeLearner(asked);
}
