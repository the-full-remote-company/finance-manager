"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import type { Ref } from "react";
import { NAV_PAGES, pageAt, type NavPage } from "../../../lib/pages.js";
import { AccountActions } from "./account-actions.js";

/**
 * The navigation: a column at the side on a computer, and the panel that the
 * menu button opens below 1024 pixels (feature 007, research R3). Client
 * Component because usePathname (active state) re-renders on navigation —
 * layouts do not.
 */
export function AppNav({
  id,
  ref,
  displayName,
  onChoose,
}: {
  id: string;
  ref: Ref<HTMLElement>;
  displayName: string | null;
  /** A page was chosen, which may be the one that is open. */
  onChoose: () => void;
}) {
  const pathname = usePathname();
  const t = useTranslations();
  const current = pageAt(pathname)?.navHref;

  function renderList(group: NavPage["group"]) {
    return (
      <ul className="app-sidebar__list" role="list">
        {NAV_PAGES.filter((page) => page.group === group).map((page) => (
          <li key={page.href}>
            <Link
              href={page.href}
              className="app-sidebar__link"
              aria-current={page.href === current ? "page" : undefined}
              onClick={onChoose}
            >
              {t(page.titleKey)}
            </Link>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <nav id={id} ref={ref} className="app-sidebar" aria-label={t("nav.sidebarLabel")}>
      {renderList("main")}

      <p className="app-sidebar__section-label">{t("nav.settingsGroup")}</p>

      {renderList("settings")}

      <div className="app-sidebar__account lg:hidden">
        <AccountActions displayName={displayName} />
      </div>
    </nav>
  );
}
