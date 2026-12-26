"use client";

import { Icon } from "@finance/ui";
import { useTranslations } from "next-intl";

/** The name of the app with its sign: in the navigation, and before signing in. */
export function AppName() {
  const t = useTranslations("app");
  return (
    <span className="app-name">
      <span className="app-name__logo">
        <Icon name="account" />
      </span>
      {t("name")}
    </span>
  );
}
