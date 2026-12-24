"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { trpc } from "../../../lib/trpc/browser.js";

/** The name of the signed-in user, or null until it is known. */
export function useDisplayName(): string | null {
  const [displayName, setDisplayName] = useState<string | null>(null);

  useEffect(() => {
    void trpc.auth.session.query({}).then((session) => {
      if (session?.displayName) setDisplayName(session.displayName);
    });
  }, []);

  return displayName;
}

/** User name and signing out, at the end of the navigation. */
export function AccountActions({ displayName }: { displayName: string | null }) {
  const router = useRouter();
  const t = useTranslations("nav");

  async function handleSignOut() {
    await trpc.auth.signOut.mutate({});
    if (typeof caches !== "undefined") {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    }
    router.push("/sign-in");
  }

  return (
    <>
      {displayName ? <span className="app-sidebar__user">{displayName}</span> : null}
      <button
        type="button"
        className="app-sidebar__signout"
        onClick={() => {
          void handleSignOut();
        }}
      >
        {t("signOut")}
      </button>
    </>
  );
}
