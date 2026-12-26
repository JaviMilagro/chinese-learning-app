import { useId, type KeyboardEvent, type ReactNode } from "react";
import styles from "./SegmentedTabs.module.css";

// One tab is shown at a time. Arrows, Home and End move between them, and the
// Tab key goes on to the panel.
export function SegmentedTabs<Id extends string>({
  label,
  tabs,
  value,
  onChange,
  fill = false,
  children,
}: {
  label: string;
  // `muted`: there is nothing to do behind it, and it opens to say why. Where
  // a list says which tabs are muted, `false` too, every other tab is dark.
  tabs: readonly {
    id: Id;
    label: string;
    count?: number;
    muted?: boolean;
  }[];
  value: Id;
  onChange: (id: Id) => void;
  // On a phone the panel takes the rest of the screen.
  fill?: boolean;
  // What the selected tab shows.
  children: ReactNode;
}) {
  const panel = useId();
  const selected = tabs.findIndex((tab) => tab.id === value);

  function move(event: KeyboardEvent<HTMLButtonElement>) {
    // Alt+Left and its like belong to the browser.
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const to = {
      ArrowLeft: selected - 1,
      ArrowRight: selected + 1,
      Home: 0,
      End: tabs.length - 1,
    }[event.key];
    const next =
      to === undefined ? undefined : tabs[(to + tabs.length) % tabs.length];
    if (!next) return;
    event.preventDefault();
    onChange(next.id);
    document.getElementById(`${panel}-${next.id}`)?.focus();
  }

  return (
    <>
      <div role="tablist" aria-label={label} className={styles.list}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            id={`${panel}-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={tab.id === value}
            aria-controls={panel}
            tabIndex={tab.id === value ? 0 : -1}
            data-muted={tab.muted}
            className={styles.tab}
            onClick={() => {
              onChange(tab.id);
            }}
            onKeyDown={move}
          >
            {tab.label}
            {/* A space for the name read out: "Saved 4", not "Saved4". */}{" "}
            {tab.count !== undefined && (
              <span className={styles.count}>{tab.count}</span>
            )}
          </button>
        ))}
      </div>
      <div
        id={panel}
        role="tabpanel"
        aria-labelledby={`${panel}-${value}`}
        // So that Tab reaches a panel with nothing to focus in it.
        tabIndex={0}
        className={[styles.panel, fill && styles.fill]
          .filter(Boolean)
          .join(" ")}
      >
        {children}
      </div>
    </>
  );
}
