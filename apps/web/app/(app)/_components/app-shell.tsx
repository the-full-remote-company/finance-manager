"use client";

import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useDisplayName } from "./account-actions.js";
import { AppNav } from "./app-nav.js";
import { AppTopbar } from "./app-topbar.js";

/** From here on the navigation is a column beside the page (research R2). */
const COMPUTER = "(width >= 64rem)";

/**
 * App shell: top bar, navigation and content. Holds the one state they share,
 * whether the menu is open (feature 007, data-model.md). On a computer there is
 * no menu button, so it never is.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const menuId = useId();
  const menuButton = useRef<HTMLButtonElement>(null);
  const navigation = useRef<HTMLElement>(null);
  const displayName = useDisplayName();

  // The address where the menu was opened. Any other address closes it: a
  // chosen page as well as the back button of the browser (research R4).
  const [openedAt, setOpenedAt] = useState<string | null>(null);
  if (openedAt !== null && openedAt !== pathname) setOpenedAt(null);
  const menuOpen = openedAt === pathname;

  function close() {
    setOpenedAt(null);
  }

  useEffect(() => {
    if (!menuOpen) return;
    const panel = navigation.current;
    const button = menuButton.current;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    const computer = window.matchMedia(COMPUTER);
    document.addEventListener("keydown", onKeyDown);
    computer.addEventListener("change", close);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      computer.removeEventListener("change", close);
      // However the menu was closed, the focus must not stay in a hidden panel.
      // Safari does not focus a button that is tapped, so it can also be
      // nowhere. On a computer the button is not there and takes no focus.
      const focused = document.activeElement;
      if (focused === document.body || panel?.contains(focused)) button?.focus();
    };
  }, [menuOpen]);

  return (
    <div className="app-shell" data-menu={menuOpen ? "open" : "closed"}>
      <AppTopbar
        menuOpen={menuOpen}
        menuId={menuId}
        menuButton={menuButton}
        displayName={displayName}
        onMenuButton={() => {
          setOpenedAt(menuOpen ? null : pathname);
        }}
      />
      <div className="app-body">
        <AppNav id={menuId} ref={navigation} displayName={displayName} onChoose={close} />
        <div className="app-content" inert={menuOpen}>
          {children}
        </div>
      </div>
    </div>
  );
}
