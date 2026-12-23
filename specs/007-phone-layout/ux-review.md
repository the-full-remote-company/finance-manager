# UX Review: Phone Layout

**Date**: 2026-12-19 | **Reviewed**: the first draft of [spec.md](spec.md) and its sketch

The owner asked for this check. It is a review by rules and sources, not a test with users. Where no
source is named, the judgement is the reviewer's own.

## Findings

| # | Finding in the first draft | Guidance | Result |
|---|---|---|---|
| 1 | The monthly plan did not say which page is open | Show the location by several signals at once: marked entry, heading, page title [1] | FR-010, FR-013, FR-016 |
| 2 | After scrolling, neither page nor menu was visible | Consider navigation that stays in place [2] | FR-011 |
| 3 | After scrolling, the month was not visible, so a figure could be read under the wrong month | Follows from 1. Wrong months were the main defect of feature 006 | FR-012 |
| 4 | The menu button was on the right | The top left is where people look for a hidden menu. Use three lines and the label "Menu" [3] | FR-009 |
| 5 | Hidden navigation is used less than partly visible navigation: in 57 % instead of 86 % of tasks on phones [4] | Show up to 4 main pages openly, hide the rest only when there are more [4] | Accepted, see "Assumptions" in the specification |
| 6 | A bar at the bottom (option B) | Three to five destinations of equal rank [5]. There are seven, with long names | Not chosen |
| 7 | Nothing showed that an entry of the list can be tapped | A link over the whole entry should be named by its title, not by all its text [6] | FR-020 |
| 8 | A shortened name in the plan could not be read by touch | Shortened text is acceptable if the complete text can be reached [7] | FR-003 |
| 9 | No way back from a commitment in the installed app | Own judgement | FR-015 |
| 10 | Accounts, rhythm and deadline are 11 pixels small | Own judgement: 13 pixels, the next size of the design system | FR-008 |
| 11 | The rhythm was apart from the amount, and the deadline mark apart from the deadline | Own judgement: what belongs together stands together | FR-019 |
| 12 | "Umbenennen" and "Löschen" next to each other, and deleting does not ask first | Own judgement | FR-023, and a finding for another specification |

## What was confirmed

- 320 pixels as the smallest width is the limit of WCAG 2.2 for reading without scrolling sideways [7].
- 44 pixels for targets is stricter than the 24 that WCAG 2.2 AA demands, and is recommended for important controls [8]. The constitution demands 44.
- "Verfügbar" first on a phone, one column, and the order and names of the navigation as on a computer (own judgement).

## Sources

1. Nielsen Norman Group: [Navigation: You Are Here](https://www.nngroup.com/articles/navigation-you-are-here/)
2. Nielsen Norman Group: [Article on finding the navigation on mobile](https://www.nngroup.com/articles/find-navigation-mobile-even-hamburger/)
3. Nielsen Norman Group: [Hamburger Menu Icon Recognizability](https://www.nngroup.com/articles/hamburger-menu-icon-recognizability/) (2025)
4. Nielsen Norman Group: [Hamburger Menus](https://www.nngroup.com/articles/hamburger-menus/) (2016, 179 participants, 6 websites). It tested websites, not an app that people use regularly, so the effect here may differ.
5. Android Developers: [Layouts and navigation patterns](https://developer.android.com/design/ui/mobile/guides/layout-and-content/layout-and-nav-patterns)
6. Adrian Roselli: [Block Links, Cards, Clickable Regions](https://adrianroselli.com/2020/02/block-links-cards-clickable-regions-etc.html). Only read in search results, together with several similar guides.
7. W3C: [Understanding Reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html). Partly read as a summary.
8. W3C: [Understanding Target Size (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)
