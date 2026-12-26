import { lockHint } from "../lib/format";
import { useMessage } from "./focus";
import { LevelPicker } from "./LevelPicker";
import { ScreenHeader } from "./ScreenHeader";

// The top of a section's hub: its header with the level picker, and under it
// what is said about a locked level.
export function HubHeader({
  label,
  title,
  level,
  highestUnlockedLevel,
  onBack,
  onLevel,
}: {
  label: string;
  title: string;
  // Missing until the profile is read: there is no picker then.
  level: number | null | undefined;
  highestUnlockedLevel: number | null | undefined;
  onBack: () => void;
  // A level that is open was picked.
  onLevel: (level: number) => void;
}) {
  const [notice, say] = useMessage();
  return (
    <>
      <ScreenHeader
        backLabel="Back to Home"
        onBack={onBack}
        label={label}
        title={title}
        trailing={
          level &&
          highestUnlockedLevel && (
            <LevelPicker
              highestUnlockedLevel={highestUnlockedLevel}
              value={level}
              onChange={(next) => {
                say(null);
                onLevel(next);
              }}
              onLocked={(locked) => {
                say(lockHint(locked, highestUnlockedLevel));
              }}
            />
          )
        }
      />
      {notice}
    </>
  );
}
