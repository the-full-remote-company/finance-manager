import type { ReactNode } from "react";

export interface ViewSwitchProps<T extends string> {
  /** Name of the group for screen readers. */
  label: string;
  views: readonly { value: T; label: string }[];
  chosen: T;
  onChoose: (value: T) => void;
}

/** One of a few views of the same figures (feature 010, FR-031). */
export function ViewSwitch<T extends string>({
  label,
  views,
  chosen,
  onChoose,
}: ViewSwitchProps<T>): ReactNode {
  return (
    <div className="seg ui-view-switch" role="group" aria-label={label}>
      {views.map((view) => (
        <button
          key={view.value}
          type="button"
          aria-pressed={view.value === chosen}
          onClick={() => {
            onChoose(view.value);
          }}
        >
          {view.label}
        </button>
      ))}
    </div>
  );
}
