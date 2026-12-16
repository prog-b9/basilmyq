import "server-only";

import { cache } from "react";
import { headers } from "next/headers";

import { getAuth } from "./auth";
import { getAuthEnv } from "./auth-env";
import { type Session, resolveAdminSession } from "./admin-session";

/**
 * Reads the admin session for the current request. `cache()` keeps it to one
 * lookup per render pass, however many components ask.
 */
export const getSession = cache(async (): Promise<Session | null> =>
  resolveAdminSession(getAuth(), await headers(), getAuthEnv().adminEmails),
);

export type { Session };
