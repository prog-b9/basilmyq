import { memoryAdapter } from "better-auth/adapters/memory";

import { createAuth } from "@/lib/auth/create-auth";

export const ADMIN = "admin@example.com";
export const OUTSIDER = "outsider@example.com";

/**
 * The app's real Better Auth configuration over an in-memory database. Codes
 * that would have been emailed are captured in `sent` instead.
 */
export function createTestAuth(options: { secureCookies?: boolean } = {}) {
  const sent: { email: string; otp: string }[] = [];

  const auth = createAuth({
    database: memoryAdapter({
      user: [],
      session: [],
      account: [],
      verification: [],
    }),
    secret: "test-secret-that-is-at-least-32-characters-long",
    baseURL: "http://localhost:3000",
    adminEmails: [ADMIN],
    sendOtp: async (message) => {
      sent.push(message);
    },
    secureCookies: options.secureCookies ?? false,
  });

  /** Asks for a sign-in code and returns the one that was "emailed". */
  async function requestCode(email: string): Promise<string | undefined> {
    const before = sent.length;
    await auth.api.sendVerificationOTP({ body: { email, type: "sign-in" } });
    return sent.length > before ? sent.at(-1)?.otp : undefined;
  }

  /** Never matches a real code: real codes are six digits, this one differs from `code`. */
  function wrongCodeFor(code: string): string {
    return code === "000000" ? "111111" : "000000";
  }

  return { auth, sent, requestCode, wrongCodeFor };
}

/** The Better Auth error code an API call rejected with, or "resolved". */
export async function errorCodeOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
    return "resolved";
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "body" in error &&
      error.body &&
      typeof error.body === "object" &&
      "code" in error.body
    ) {
      return String(error.body.code);
    }
    return error instanceof Error ? error.message : "unknown";
  }
}
