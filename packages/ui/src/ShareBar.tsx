import type { CSSProperties, ReactNode } from "react";

export interface SharePart {
  id: string;
  /** Minor units, or any other whole number of the same kind as `whole`. */
  value: bigint;
  /** `light` is only for areas without text: it is the accent, faded. */
  tone: "strong" | "light";
}

export interface ShareBarProps {
  /** What all parts are a share of. Without any whole there is no bar. */
  whole: bigint;
  parts: readonly SharePart[];
  size?: "large" | "small";
}

/** Lengths have four digits. They are never shown as an amount (research R6). */
const LENGTH = 10_000n;

/**
 * How one whole is divided (feature 010, FR-010, FR-019).
 *
 * It repeats amounts that stand beside it as text, so it is hidden from screen
 * readers. The parts share the width of the bar, so whatever they are, together
 * they never need more than that. A part that is too small to be seen keeps the
 * minimum width of its style.
 */
export function ShareBar({ whole, parts, size = "large" }: ShareBarProps): ReactNode {
  if (whole <= 0n) return null;

  let left = whole;
  const shown: { id: string; tone: SharePart["tone"] | "rest"; value: bigint }[] = [];
  for (const { id, tone, value } of parts) {
    const fitting = value < left ? value : left;
    if (fitting <= 0n) continue;
    shown.push({ id, tone, value: fitting });
    left -= fitting;
  }
  if (left > 0n) shown.push({ id: "rest", tone: "rest", value: left });

  return (
    <div className={`ui-share-bar ui-share-bar--${size}`} aria-hidden="true">
      {shown.map(({ id, tone, value }) => (
        <span
          key={id}
          className={`ui-share-bar__part ui-tone--${tone}`}
          style={{ flexGrow: Number((value * LENGTH) / whole) } satisfies CSSProperties}
        />
      ))}
    </div>
  );
}
