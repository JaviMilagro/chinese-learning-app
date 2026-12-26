// docs/account.md §3.4 and §8; design/Profile.

import { useState } from "react";
import { useProfile, type Profile as Learner } from "../../data/functions";
import { count } from "../../lib/format";
import { next } from "../../lib/levels";
import { useLeave } from "../../ui/useLeave";
import { Loading } from "../../ui/Loading";
import { ScreenHeader } from "../../ui/ScreenHeader";
import { SectionBackground } from "../../ui/SectionBackground";
import { Credits } from "./Credits";
import { DeleteDialog } from "./DeleteDialog";
import { LevelCard } from "./LevelCard";
import { NameCard } from "./NameCard";
import { PrivacySheet } from "./Privacy";
import styles from "./profile.module.css";
import { LinkRow, Row } from "./Row";
import { SignOutSheet } from "./SignOutSheet";
import { useOnline } from "./useOnline";

type Open = "privacy" | "credits" | "signOut" | "delete" | null;

function Shown({ learner }: { learner: Learner }) {
  const [open, setOpen] = useState<Open>(null);
  const close = () => {
    setOpen(null);
  };
  // Set since onboarding, which the guard asks for.
  const preview = next(learner.highestUnlockedLevel ?? 1);
  return (
    <>
      <NameCard name={learner.name} />
      <LevelCard learner={learner} />
      <div className={styles.rows}>
        {preview && (
          <LinkRow to="/profile/preview">
            Preview {preview.label} · {count(preview.cumulativeWords)} words
          </LinkRow>
        )}
        <LinkRow to="/profile/levels">Change level</LinkRow>
        <Row
          onOpen={() => {
            setOpen("privacy");
          }}
        >
          Privacy &amp; stored data
        </Row>
        <Row
          onOpen={() => {
            setOpen("credits");
          }}
        >
          Credits
        </Row>
        <Row
          onOpen={() => {
            setOpen("signOut");
          }}
        >
          Sign out
        </Row>
        <Row
          danger
          onOpen={() => {
            setOpen("delete");
          }}
        >
          Delete account
        </Row>
      </div>
      {open === "privacy" && (
        <PrivacySheet
          title="Privacy & stored data"
          done="Done"
          onClose={close}
        />
      )}
      {open === "credits" && <Credits onClose={close} />}
      {open === "signOut" && <SignOutSheet onClose={close} />}
      {open === "delete" && <DeleteDialog onClose={close} />}
    </>
  );
}

export function Profile() {
  const learner = useProfile();
  const online = useOnline();
  const back = useLeave("/");
  return (
    <SectionBackground section="account">
      <div className={styles.page}>
        <ScreenHeader
          label="我的 · wǒ de"
          title="Profile"
          backLabel="Back"
          onBack={back}
          trailing={!online && <span className={styles.pill}>Offline</span>}
        />
        {learner ? <Shown learner={learner} /> : <Loading />}
      </div>
    </SectionBackground>
  );
}
