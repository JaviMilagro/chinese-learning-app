// The Vocabulary hub (docs/vocabulary.md 5.1).

import { useRef } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { setLevel, useProfile, useReviewItems } from "../../data/functions";
import { CONTENT_MAX_LEVEL } from "../../lib/config";
import { lockHint } from "../../lib/format";
import { useMessage } from "../../ui/focus";
import { LevelPicker } from "../../ui/LevelPicker";
import { Loading } from "../../ui/Loading";
import { ScreenHeader } from "../../ui/ScreenHeader";
import { SegmentedTabs } from "../../ui/SegmentedTabs";
import { SectionBackground } from "../../ui/SectionBackground";
import { Browse } from "./Browse";
import { savedItems } from "./savedList";
import { Saved } from "./Saved";
import { Today } from "./Today";
import { forgetRow } from "./useWordList";
import { WithCards } from "./WithCards";

export function Hub() {
  const profile = useProfile();
  const navigate = useNavigate();
  const { key } = useLocation();
  const [params, setParams] = useSearchParams();
  const asked = params.get("tab");
  const tab = asked === "saved" || asked === "browse" ? asked : "today";
  const items = useReviewItems("word");
  // Each tab starts without the other's filters.
  const show = (next: string) => {
    setParams(next === "today" ? {} : { tab: next }, { replace: true });
  };
  // Browse's search and topic, kept while another tab is open.
  const browsed = useRef("");
  const pick = (next: string) => {
    // The open tab keeps its filters.
    if (next === tab) return;
    if (tab === "browse") browsed.current = params.toString();
    if (next === "browse" && browsed.current)
      setParams(browsed.current, { replace: true });
    else show(next);
  };
  const [notice, say] = useMessage();
  const level = profile?.hskLevel;
  const highest = profile?.highestUnlockedLevel;
  const tabs = [
    { id: "today", label: "Today" },
    {
      id: "saved",
      label: "Saved",
      count: items && level ? savedItems(items, level).length : undefined,
    },
    { id: "browse", label: "Browse" },
  ] as const;

  return (
    <SectionBackground section="vocabulary">
      <ScreenHeader
        backLabel="Back to Home"
        onBack={() => {
          forgetRow(key);
          void navigate("/");
        }}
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
                browsed.current = "";
                show(tab);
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
        <SegmentedTabs
          label="Vocabulary"
          tabs={tabs}
          value={tab}
          onChange={pick}
          // Today's word list and Saved's button stand at the foot.
          fill={tab !== "browse"}
        >
          {tab === "saved" ? (
            // A saved word may be above the learner's level.
            <WithCards key="saved" level={CONTENT_MAX_LEVEL}>
              {(cards) => <Saved level={level} cards={cards} />}
            </WithCards>
          ) : (
            <WithCards key={`HSK ${String(level)}`} level={level}>
              {(cards) =>
                tab === "today" ? (
                  <Today level={level} cards={cards} />
                ) : (
                  <Browse level={level} cards={cards} />
                )
              }
            </WithCards>
          )}
        </SegmentedTabs>
      ) : (
        <Loading />
      )}
    </SectionBackground>
  );
}
