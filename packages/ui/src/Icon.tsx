import type { ReactNode } from "react";

/** Lines of the 13 drawings, on a ground of 24 by 24 (feature 010, research R7). */
const DRAWINGS = {
  home: "M4 11l8-7 8 7v9h-5v-6H9v6H4z",
  plan: "M5 6h14v14H5zM5 10h14M9 3.5v4M15 3.5v4",
  list: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01",
  transfer: "M4 8h15M15.5 4.5L19 8l-3.5 3.5M20 16H5M8.5 12.5L5 16l3.5 3.5",
  account: "M4 10l8-5.5 8 5.5zM6.5 10v7M10.2 10v7M13.8 10v7M17.5 10v7M4 20h16",
  category: "M4 4h8l8.5 8.5-8 8L4 12zM8.5 8.5h.01",
  data: "M12 3l7.5 3v5.5c0 4.5-3 7.8-7.5 9.5-4.5-1.7-7.5-5-7.5-9.5V6z",
  menu: "M4 6h16M4 12h16M4 18h16",
  previous: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
  calendar:
    "M4 5h16v16H4zM4 10h16M8 3v4M16 3v4M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01",
  down: "M5 9l7 7 7-7",
  plus: "M12 5v14M5 12h14",
} as const;

export type IconName = keyof typeof DRAWINGS;

export const ICON_NAMES = Object.keys(DRAWINGS) as IconName[];

export interface IconProps {
  name: IconName;
}

/**
 * A line drawing in the colour of the text beside it. It accompanies a word and
 * never replaces it (FR-005), so it is always hidden from screen readers.
 */
export function Icon({ name }: IconProps): ReactNode {
  return (
    <svg
      className="ui-icon"
      aria-hidden="true"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={DRAWINGS[name]} />
    </svg>
  );
}
