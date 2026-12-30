// The frame of a screen about one stored mock result, opened from its score
// report: its header, its way back, and what it shows once the result is read.

import type { ReactNode } from "react";
import { Navigate, useParams } from "react-router";
import { useMockResult } from "../../../data/functions";
import type { TestResult } from "../../../data/results";
import { byId } from "../../../lib/levels";
import { Button } from "../../../ui/Button";
import { Dock } from "../../../ui/Dock";
import { Loading } from "../../../ui/Loading";
import { ScreenHeader } from "../../../ui/ScreenHeader";
import { SectionBackground } from "../../../ui/SectionBackground";
import { useLeave } from "../../../ui/useLeave";
import { tapCounts } from "../../../lib/once";

type Content = (result: TestResult) => ReactNode;

function Found({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: Content;
}) {
  const result = useMockResult(id);
  const report = `/test/mock/results/${id}`;
  const leave = useLeave(report);
  // The score report says what there is instead.
  if (result === null || result === "waiting")
    return <Navigate to={report} replace />;
  return (
    <SectionBackground section="testme">
      <ScreenHeader
        backLabel="Back to the score report"
        onBack={leave}
        label={result ? byId(result.level).label : "HSK mock"}
        labelLang="en"
        title={title}
      />
      {result ? children(result) : <Loading />}
      <Dock>
        <Button
          onClick={(clicks) => {
            if (tapCounts(clicks)) leave();
          }}
        >
          Done
        </Button>
      </Dock>
    </SectionBackground>
  );
}

export function ResultScreen(props: { title: string; children: Content }) {
  const { id = "" } = useParams();
  return <Found key={id} id={id} {...props} />;
}
