"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";

/**
 * Sidebar navigation. Client Component because usePathname (active state)
 * re-renders on navigation — layouts do not.
 */
export function AppNav() {
  const pathname = usePathname();
  const t = useTranslations("nav");

  function isActive(href: string) {
    if (href === "/dashboard") return pathname === "/dashboard";
    return pathname.startsWith(href);
  }

  const mainLinks = [
    { href: "/dashboard",   label: t("dashboard")   },
    { href: "/plan",        label: t("plan")        },
    { href: "/commitments", label: t("commitments") },
    { href: "/transfers",   label: t("transfers")   },
  ];

  const settingsLinks = [
    { href: "/settings/accounts", label: t("accounts") },
    { href: "/settings/categories", label: t("categories") },
    { href: "/settings/data", label: t("dataRights") },
  ];

  return (
    <nav className="app-sidebar" aria-label={t("sidebarLabel")}>
      <ul className="app-sidebar__list" role="list">
        {mainLinks.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className="app-sidebar__link"
              aria-current={isActive(link.href) ? "page" : undefined}
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>

      <p className="app-sidebar__section-label">{t("settingsGroup")}</p>

      <ul className="app-sidebar__list" role="list">
        {settingsLinks.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className="app-sidebar__link"
              aria-current={isActive(link.href) ? "page" : undefined}
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
