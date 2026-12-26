// The Test Me hub (docs/test-me.md §4).

import type { ComponentType } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { setLevel, useProfile } from "../../data/functions";
import { lockHint } from "../../lib/format";
import { useMessage } from "../../ui/focus";
import { LevelPicker } from "../../ui/LevelPicker";
import { Loading } from "../../ui/Loading";
import { ScreenHeader } from "../../ui/ScreenHeader";
import { SectionBackground } from "../../ui/SectionBackground";
import { SegmentedTabs } from "../../ui/SegmentedTabs";
import { QuizTab } from "./QuizTab";

export interface Tabs {
  Mock: ComponentType<{ level: number }>;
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
  const [notice, say] = useMessage();
  const tab = TABS.find(({ id }) => id === params.get("tab"))?.id ?? "quiz";
  const level = profile?.hskLevel;
  const highest = profile?.highestUnlockedLevel;
  // In place, so that Back leaves the hub.
  const change = (
    name: string,
    pick: (asked: string | null) => string | null,
  ) => {
    // Not `params`, which is as old as the last drawing of the screen.
    const next = new URLSearchParams(window.location.search);
    const value = pick(next.get(name));
    if (value === null) next.delete(name);
    else next.set(name, value);
    setParams(next, { replace: true });
  };
  return (
    <SectionBackground section="testme" hub>
      <ScreenHeader
        backLabel="Back to Home"
        onBack={() => {
          void navigate("/");
        }}
        label="测试 · cèshì"
        title="Test Me"
        trailing={
          level &&
          highest && (
            <LevelPicker
              highestUnlockedLevel={highest}
              value={level}
              onChange={(next) => {
                say(null);
                // Another level starts with every skill (docs/test-me.md §4.1).
                change("skills", () => null);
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
        <SegmentedTabs
          label="Test mode"
          tabs={TABS}
          value={tab}
          onChange={(next) => {
            change("tab", () => (next === "quiz" ? null : next));
          }}
        >
          {tab === "quiz" ? (
            <QuizTab key={level} level={level} change={change} />
          ) : tab === "mock" ? (
            <Mock level={level} />
          ) : (
            <Speaking level={level} />
          )}
        </SegmentedTabs>
      ) : (
        <Loading />
      )}
    </SectionBackground>
  );
}
