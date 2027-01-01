import { isRegistrationOpen } from "@finance/api/registration";
import { SignInForm } from "./sign-in-form.js";

/** Without a link to register while registration is closed (feature 012, FR-006). */
export default function SignInPage() {
  return <SignInForm registrationOpen={isRegistrationOpen()} />;
}
