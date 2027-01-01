import { isRegistrationOpen } from "@finance/api/registration";
import { RegisterForm } from "./register-form.js";
import { RegistrationClosed } from "./registration-closed.js";

/** The server refuses a closed registration by itself; this page only says so (FR-007). */
export default function RegisterPage() {
  return isRegistrationOpen() ? <RegisterForm /> : <RegistrationClosed />;
}
