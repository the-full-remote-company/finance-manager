// Public entry point for @finance/auth.
export { ARGON2ID_PARAMETERS, hashPassword, verifyPassword } from "./password.js";
export {
  createAccount,
  setPassword,
  type CreatedAccount,
  type NewAccount,
} from "./create-account.js";
export {
  SESSION_TOKEN_BYTES,
  hashSessionToken,
  isExpired,
  issueSessionToken,
  tokenHashEquals,
  type IssuedSessionToken,
  type SessionLifetime,
} from "./session.js";
export {
  AUDIT_DETAIL_KEYS,
  hashIp,
  recordAuditEvent,
  type AuditDetail,
  type AuditEventInput,
  type AuditEventType,
} from "./audit.js";
export {
  composeConfirmToken,
  issueConfirmToken,
  parseConfirmToken,
  verifyConfirmToken,
  supersedePreviousTokens,
} from "./confirm-token.js";
export { sendConfirmationEmail } from "./email.js";
