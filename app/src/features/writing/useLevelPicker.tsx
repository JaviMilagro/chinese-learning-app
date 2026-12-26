import { setLevel, type Profile } from "../../data/functions";
import { lockHint } from "../../lib/format";
import { useMessage } from "../../ui/focus";
import { LevelPicker } from "../../ui/LevelPicker";

// The level picker of a screen's header, and what it says about a locked level.
// `onLevel` hears of another level before it is stored; the picker says nothing
// when the one already shown is picked.
export function useLevelPicker(
  profile: Profile | undefined | null,
  onLevel: () => void,
) {
  const [notice, say] = useMessage();
  const level = profile?.hskLevel;
  const highest = profile?.highestUnlockedLevel;
  const picker = level && highest && (
    <LevelPicker
      value={level}
      highestUnlockedLevel={highest}
      onLocked={(locked) => {
        say(lockHint(locked, highest));
      }}
      onChange={(next) => {
        say(null);
        onLevel();
        void setLevel(next);
      }}
    />
  );
  return { level, picker, notice };
}
