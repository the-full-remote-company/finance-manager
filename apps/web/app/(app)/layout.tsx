import { AppNav } from "./_components/app-nav.js";
import { AppTopbar } from "./_components/app-topbar.js";

/**
 * App shell: persistent top bar + sidebar + scrollable content area.
 *
 * Server Component — only the two client sub-components (AppTopbar,
 * AppNav) need interactivity (sign-out mutation, usePathname for active
 * state). Keeping this layer as a Server Component avoids adding a
 * client boundary around the entire subtree.
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="app-shell">
      <AppTopbar />
      <div className="app-body">
        <AppNav />
        <div className="app-content">{children}</div>
      </div>
    </div>
  );
}
