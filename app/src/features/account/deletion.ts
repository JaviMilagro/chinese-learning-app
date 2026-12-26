// Removing the account (docs/account.md §3.4 and §8), and telling the sign-in
// screen that it happened.

import { api } from "../../data/api";
import { signOut } from "../../data/account";
import { currentUserId } from "../../data/learner";

// Kept for this tab only, and holds nothing of the learner's.
const DELETED = "chinese-learning-app.account-deleted";

export async function deleteAccount(): Promise<void> {
  const asked = currentUserId();
  await api.deleteAccount();
  // Only the account that was asked about: another may have signed in meanwhile.
  const now = currentUserId();
  if (now !== null && now !== asked) return;
  sessionStorage.setItem(DELETED, "1");
  // Removes what the device kept.
  await signOut();
}

export const wasDeleted = () => sessionStorage.getItem(DELETED) !== null;

export const forgetDeletion = () => {
  sessionStorage.removeItem(DELETED);
};
