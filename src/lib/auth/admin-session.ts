import { isAdminEmail } from "./admin-emails";
import type { Auth } from "./create-auth";

/** What the app knows about a signed-in admin. Same shape as before Better Auth. */
export type Session = {
  email: string;
  expiresAt: Date;
};

/**
 * Resolves the Better Auth session carried by these headers, and accepts it
 * only while its email is still in the allowlist — so removing an address from
 * ADMIN_EMAILS locks that admin out immediately, without waiting for expiry.
 * Any failure reads as "no session".
 */
export async function resolveAdminSession(
  auth: Auth,
  headers: Headers,
  adminEmails: readonly string[],
): Promise<Session | null> {
  const result = await auth.api.getSession({ headers }).catch(() => null);
  if (!result) return null;

  if (!isAdminEmail(result.user.email, adminEmails)) return null;

  return {
    email: result.user.email,
    expiresAt: new Date(result.session.expiresAt),
  };
}
