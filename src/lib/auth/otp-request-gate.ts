import { isAdminEmail } from "./admin-emails";
import { type OtpRequestStore, consumeOtpRequest } from "./otp-request-limit";

export type OtpRequestGate =
  | { status: "allowed" }
  | { status: "unauthorized" }
  | { status: "rate-limited"; retryAfterSeconds: number };

/**
 * Decides whether a sign-in code may be sent to this email.
 *
 * The request limit is consumed first, for every address, so the "not
 * authorised" answer cannot be used to test addresses any faster than the
 * limit allows.
 */
export async function gateOtpRequest(
  email: string,
  adminEmails: readonly string[],
  store: OtpRequestStore,
  now?: Date,
): Promise<OtpRequestGate> {
  const decision = await consumeOtpRequest(email, store, now);
  if (!decision.allowed) {
    return {
      status: "rate-limited",
      retryAfterSeconds: decision.retryAfterSeconds,
    };
  }

  if (!isAdminEmail(email, adminEmails)) return { status: "unauthorized" };

  return { status: "allowed" };
}
