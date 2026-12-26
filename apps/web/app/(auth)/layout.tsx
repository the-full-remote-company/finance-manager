import type { ReactNode } from "react";
import { AppName } from "../_components/app-name.js";

/**
 * The pages before signing in: the name of the app, and below it one column of
 * limited width (feature 010, FR-016). Each page puts its content into a `Card`
 * and the way to the other page below it, as in the images.
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="auth">
      <p className="auth__name">
        <AppName />
      </p>
      {children}
    </div>
  );
}
