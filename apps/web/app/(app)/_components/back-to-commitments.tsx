"use client";

import { Icon } from "@finance/ui";
import Link from "next/link";
import { useTranslations } from "next-intl";

/**
 * The way back from a new or an opened commitment, below 1024 pixels only: an
 * installed app has no back button of a browser (FR-015).
 */
export function BackToCommitments() {
  const t = useTranslations("commitments.form");
  return (
    <Link href="/commitments" className="back-link lg:hidden">
      <Icon name="previous" />
      {t("backToList")}
    </Link>
  );
}
