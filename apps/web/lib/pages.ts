/**
 * The pages after signing in: one list for the navigation and for the name in
 * the top bar, so that the two cannot disagree (feature 007, research R5).
 */

export interface NavPage {
  href: string;
  /** Key of the page's name in messages/de.json. */
  titleKey: string;
  group: "main" | "settings";
}

/** In the order of the navigation. */
export const NAV_PAGES: readonly NavPage[] = [
  { href: "/dashboard", titleKey: "nav.dashboard", group: "main" },
  { href: "/plan", titleKey: "nav.plan", group: "main" },
  { href: "/commitments", titleKey: "nav.commitments", group: "main" },
  { href: "/transfers", titleKey: "nav.transfers", group: "main" },
  { href: "/settings/accounts", titleKey: "nav.accounts", group: "settings" },
  { href: "/settings/categories", titleKey: "nav.categories", group: "settings" },
  { href: "/settings/data", titleKey: "nav.dataRights", group: "settings" },
];

export interface CurrentPage {
  titleKey: string;
  /** The entry that the navigation marks. */
  navHref: string;
}

/** What is open at an address, or null for an address without a top bar. */
export function pageAt(address: string): CurrentPage | null {
  const entry = NAV_PAGES.find(({ href }) => address === href || address.startsWith(`${href}/`));
  if (entry === undefined) return null;

  // Pages below the commitment list have a title of their own.
  let { titleKey } = entry;
  if (entry.href === "/commitments" && address !== entry.href) {
    titleKey =
      address === "/commitments/new" ? "commitments.form.title" : "commitments.form.editTitle";
  }
  return { titleKey, navHref: entry.href };
}
