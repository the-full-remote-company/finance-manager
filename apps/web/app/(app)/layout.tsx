import { AppShell } from "./_components/app-shell.js";

/**
 * Every page after signing in stands in the app shell. This stays a Server
 * Component: the shell is a client one, the pages are only passed through it.
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
