"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { trpc } from "../../../lib/trpc/browser.js";

/**
 * Top navigation bar. Client Component because it needs sign-out (mutation)
 * and the user's display name (tRPC query). Kept separate from the layout so
 * the layout itself can stay a Server Component.
 */
export function AppTopbar() {
  const router = useRouter();
  const t = useTranslations("nav");
  const [displayName, setDisplayName] = useState<string | null>(null);

  useEffect(() => {
    void trpc.auth.session.query({}).then((session) => {
      if (session?.displayName) setDisplayName(session.displayName);
    });
  }, []);

  async function handleSignOut() {
    await trpc.auth.signOut.mutate({});
    if (typeof caches !== "undefined") {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    }
    router.push("/sign-in");
  }

  return (
    <header className="app-topbar">
      <Link href="/dashboard" className="app-topbar__brand">
        {t("appName")}
      </Link>
      <div className="app-topbar__end">
        {displayName ? <span className="app-topbar__user">{displayName}</span> : null}
        <button
          type="button"
          className="app-topbar__signout"
          onClick={() => {
            void handleSignOut();
          }}
        >
          {t("signOut")}
        </button>
      </div>
    </header>
  );
}
