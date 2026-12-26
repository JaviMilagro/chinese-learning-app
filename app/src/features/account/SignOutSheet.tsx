// design/Profile: signing out is asked in a sheet.

import { Sheet } from "../../ui/Sheet";
import styles from "./profile.module.css";
import { SignOut } from "./SignOut";

export function SignOutSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title="Sign out on this device?" onClose={onClose}>
      <p className={styles.muted}>
        Your level, saved words and review progress stay safely in your account
        for when you sign back in.
      </p>
      <div className={styles.signOut}>
        <SignOut />
      </div>
    </Sheet>
  );
}
