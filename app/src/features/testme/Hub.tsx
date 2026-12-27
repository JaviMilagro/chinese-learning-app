// The Test Me hub (docs/test-me.md §4).

import type { ComponentType } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { setLevel, useProfile } from "../../data/functions";
import { useSpeakingOpen } from "../../data/open";
import { hasSpeakingTest } from "../../lib/levels";
import { HubHeader } from "../../ui/HubHeader";
import { Loading } from "../../ui/Loading";
import { SectionBackground } from "../../ui/SectionBackground";
import { SegmentedTabs } from "../../ui/SegmentedTabs";
import { SpeakingLater } from "./ComingLater";
import { QuizTab } from "./QuizTab";

// Changes one pick in the address, from what the address holds by then.
type Change = (
  name: string,
  pick: (asked: string | null) => string | null,
) => void;

export interface Tabs {
  Mock: ComponentType<{ level: number; change: Change }>;
  Speaking: ComponentType<{ level: number }>;
}

const TABS = [
  { id: "quiz", label: "Quick Quiz" },
  { id: "mock", label: "HSK Mock" },
  { id: "speaking", label: "HSK Speaking" },
] as const;

export function Hub({ tabs: { Mock, Speaking } }: { tabs: Tabs }) {
  const profile = useProfile();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = TABS.find(({ id }) => id === params.get("tab"))?.id ?? "quiz";
  const level = profile?.hskLevel;
  const speakingOpen = useSpeakingOpen(level);
  const silent = level ? !hasSpeakingTest(level) : false;
  // In place, so that Back leaves the hub.
  const change: Change = (name, pick) => {
    // Not `params`, which is as old as the last drawing of the screen.
    const next = new URLSearchParams(window.location.search);
    const value = pick(next.get(name));
    if (value === null) next.delete(name);
    else next.set(name, value);
    setParams(next, { replace: true });
  };
  return (
    <SectionBackground section="testme" hub>
      <HubHeader
        label="测试 · cèshì"
        title="Test Me"
        level={level}
        highestUnlockedLevel={profile?.highestUnlockedLevel}
        onBack={() => {
          void navigate("/");
        }}
        onLevel={(next) => {
          // Another level starts with every skill (docs/test-me.md §4.1).
          change("skills", () => null);
          void setLevel(next);
        }}
      />
      {/* The guard sends away anyone without a level. */}
      {level ? (
        <SegmentedTabs
          label="Test mode"
          tabs={TABS.map((one) =>
            one.id === "speaking" && silent
              ? { ...one, label: "Speaking (3+)", muted: true }
              : { ...one, muted: false },
          )}
          value={tab}
          onChange={(next) => {
            change("tab", () => (next === "quiz" ? null : next));
          }}
        >
          {tab === "quiz" ? (
            <QuizTab key={level} level={level} change={change} />
          ) : tab === "mock" ? (
            <Mock level={level} change={change} />
          ) : speakingOpen ? (
            <Speaking level={level} />
          ) : (
            <SpeakingLater level={level} />
          )}
        </SegmentedTabs>
      ) : (
        <Loading />
      )}
    </SectionBackground>
  );
}
