import "server-only";

import { getAuth } from "./auth";
import { getAuthEnv } from "./auth-env";
import { type Session, resolveAdminSession } from "./admin-session";

/**
 * The admin session for a raw request, for the proxy, which runs before any
 * React render and so cannot use `getSession()`'s `headers()`. A missing auth
 * configuration reads as "signed out" here; the login action reports it.
 */
export async function getRequestSession(
  headers: Headers,
): Promise<Session | null> {
  try {
    return await resolveAdminSession(
      getAuth(),
      headers,
      getAuthEnv().adminEmails,
    );
  } catch {
    return null;
  }
}
