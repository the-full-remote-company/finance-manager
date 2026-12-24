"use client";

import { Icon } from "@finance/ui";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import type { Ref } from "react";
import { pageAt } from "../../../lib/pages.js";

/**
 * Top bar below 1024 pixels: the menu button and the name of the open page,
 * always in view (feature 007, contracts/navigation.md). A computer has none,
 * because the navigation is always there (feature 010, research R9).
 */
export function AppTopbar({
  menuOpen,
  menuId,
  menuButton,
  onMenuButton,
}: {
  menuOpen: boolean;
  menuId: string;
  menuButton: Ref<HTMLButtonElement>;
  onMenuButton: () => void;
}) {
  const pathname = usePathname();
  const t = useTranslations();
  const titleKey = pageAt(pathname)?.titleKey;

  return (
    <header className="app-topbar lg:hidden">
      <button
        type="button"
        ref={menuButton}
        className="app-topbar__menu"
        aria-expanded={menuOpen}
        aria-controls={menuId}
        onClick={onMenuButton}
      >
        <Icon name="menu" />
        {t("nav.menu")}
      </button>
      <p className="app-topbar__title">{titleKey === undefined ? null : t(titleKey)}</p>
    </header>
  );
}
