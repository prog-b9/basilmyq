import { OTP_REQUEST_LIMIT, OTP_REQUEST_WINDOW_MINUTES } from "@/lib/constants";

import { normalizeEmail } from "./admin-emails";

/** Where OTP requests are counted. Postgres in the app, a Map in the tests. */
export type OtpRequestStore = {
  /** Request times for this email strictly after `since`, oldest first. */
  listSince(email: string, since: Date): Promise<Date[]>;
  record(email: string, at: Date): Promise<void>;
  /** Drops every request at or before `before`, for every email. */
  prune(before: Date): Promise<void>;
};

export type OtpRequestDecision =
  { allowed: true } | { allowed: false; retryAfterSeconds: number };

const WINDOW_MS = OTP_REQUEST_WINDOW_MINUTES * 60 * 1000;

/**
 * Allows `OTP_REQUEST_LIMIT` codes per email per sliding window, and records
 * the request when it is allowed. It counts every address the same way,
 * allowed or not, so the limit itself never reveals who the admin is.
 */
export async function consumeOtpRequest(
  rawEmail: string,
  store: OtpRequestStore,
  now: Date = new Date(),
): Promise<OtpRequestDecision> {
  const email = normalizeEmail(rawEmail);
  // A request exactly one window old no longer counts.
  const windowStart = new Date(now.getTime() - WINDOW_MS);

  await store.prune(windowStart);
  const recent = await store.listSince(email, windowStart);

  const oldest = recent[0];
  if (recent.length >= OTP_REQUEST_LIMIT && oldest) {
    const reopensAt = oldest.getTime() + WINDOW_MS;
    return {
      allowed: false,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((reopensAt - now.getTime()) / 1000),
      ),
    };
  }

  await store.record(email, now);
  return { allowed: true };
}
