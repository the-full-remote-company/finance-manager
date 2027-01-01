"use client";

import { Card } from "@finance/ui";
import Link from "next/link";
import { useTranslations } from "next-intl";

/** What the registration page shows while registration is closed (feature 012). */
export function RegistrationClosed() {
  const t = useTranslations("auth.registerClosed");

  return (
    <>
      <Card>
        <div className="ui-stack">
          <h1>{t("title")}</h1>
          <p>{t("message")}</p>
        </div>
      </Card>
      <Link href="/sign-in" className="btn btn--ghost btn--block auth__other">
        {t("toSignIn")}
      </Link>
    </>
  );
}
