"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import type { Ref } from "react";
import { pageAt } from "../../../lib/pages.js";
import { AccountActions } from "./account-actions.js";

/**
 * Top bar. On a computer: the name of the app, the user and signing out. Below
 * 1024 pixels: the menu button and the name of the open page, always in view
 * (feature 007, contracts/navigation.md). Which of the two shows is decided by
 * the width alone, in globals.css and by the utility `lg:hidden`.
 */
export function AppTopbar({
  menuOpen,
  menuId,
  menuButton,
  displayName,
  onMenuButton,
}: {
  menuOpen: boolean;
  menuId: string;
  menuButton: Ref<HTMLButtonElement>;
  displayName: string | null;
  onMenuButton: () => void;
}) {
  const pathname = usePathname();
  const t = useTranslations();
  const titleKey = pageAt(pathname)?.titleKey;

  return (
    <header className="app-topbar">
      <button
        type="button"
        ref={menuButton}
        className="app-topbar__menu lg:hidden"
        aria-expanded={menuOpen}
        aria-controls={menuId}
        onClick={onMenuButton}
      >
        <svg
          aria-hidden="true"
          width="20"
          height="20"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <path d="M3 5h14M3 10h14M3 15h14" />
        </svg>
        {t("nav.menu")}
      </button>
      <p className="app-topbar__title lg:hidden">{titleKey === undefined ? null : t(titleKey)}</p>

      <Link href="/dashboard" className="app-topbar__brand">
        {t("nav.appName")}
      </Link>
      <div className="app-topbar__end">
        <AccountActions displayName={displayName} />
      </div>
    </header>
  );
}
