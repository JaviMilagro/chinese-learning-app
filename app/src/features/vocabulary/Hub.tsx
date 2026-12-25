// The Vocabulary hub (docs/vocabulary.md 5.1).

import { useNavigate, useSearchParams } from "react-router";
import { setLevel, useProfile } from "../../data/functions";
import { lockHint } from "../../lib/format";
import { useMessage } from "../../ui/focus";
import { LevelPicker } from "../../ui/LevelPicker";
import { Loading } from "../../ui/Loading";
import { Reload, useStale } from "../../ui/Reload";
import { ScreenHeader } from "../../ui/ScreenHeader";
import { SectionBackground } from "../../ui/SectionBackground";
import { Browse } from "./Browse";
import { useCards } from "./useCards";

function Words({ level }: { level: number }) {
  const cards = useCards(level);
  // The app already asks for a reload when a part of it is gone: once is enough.
  const stale = useStale();
  if (cards === undefined) return <Loading />;
  if (cards === "failed")
    return stale ? null : <Reload>The words could not be loaded.</Reload>;
  return <Browse level={level} cards={cards} />;
}

export function Hub() {
  const profile = useProfile();
  const navigate = useNavigate();
  const [, setParams] = useSearchParams();
  const [notice, say] = useMessage();
  const level = profile?.hskLevel;
  const highest = profile?.highestUnlockedLevel;

  return (
    <SectionBackground section="vocabulary">
      <ScreenHeader
        backLabel="Back to Home"
        onBack={() => void navigate("/")}
        label="词汇 · cíhuì"
        title="Vocabulary"
        trailing={
          level &&
          highest && (
            <LevelPicker
              highestUnlockedLevel={highest}
              value={level}
              onChange={(next) => {
                say(null);
                // The filters named the old level's words and topics.
                setParams({}, { replace: true });
                void setLevel(next);
              }}
              onLocked={(locked) => {
                say(lockHint(locked, highest));
              }}
            />
          )
        }
      />
      {notice}
      {/* The guard sends away anyone without a level. */}
      {level ? (
        // Not the bare number: useMessage keys its notice by one.
        <Words key={`HSK ${String(level)}`} level={level} />
      ) : (
        <Loading />
      )}
    </SectionBackground>
  );
}
