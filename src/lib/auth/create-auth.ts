import { type BetterAuthOptions, betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins/email-otp";

import {
  AUTH_COOKIE_PREFIX,
  OTP_EXPIRY_MINUTES,
  OTP_LENGTH,
  OTP_MAX_ATTEMPTS,
  SESSION_MAX_AGE,
} from "@/lib/constants";

import { isAdminEmail } from "./admin-emails";

export type SendOtp = (message: {
  email: string;
  otp: string;
}) => Promise<void>;

export type CreateAuthOptions = {
  database: BetterAuthOptions["database"];
  secret: string;
  baseURL: string;
  adminEmails: readonly string[];
  sendOtp: SendOtp;
  secureCookies: boolean;
};

/**
 * Builds the Better Auth instance. A factory rather than a module-level
 * singleton so the tests can run the real configuration against an in-memory
 * database; the app's instance lives in `auth.ts`.
 *
 * Email OTP is the only way in. The allowlist is enforced three times:
 * `requestOtp` never asks for a code for an outsider, `sendVerificationOTP`
 * refuses to deliver one, and the user-create hook refuses to make an account —
 * so even a direct call to the endpoint cannot mint a non-admin session.
 */
export function createAuth(options: CreateAuthOptions) {
  return betterAuth({
    appName: "basilmyq",
    baseURL: options.baseURL,
    secret: options.secret,
    database: options.database,

    // Every flow runs through Server Actions calling `auth.api` directly, so
    // there is no HTTP handler, and Better Auth's IP limiter would never see a
    // request. The per-email limit lives in `otp-request-limit.ts` instead.
    rateLimit: { enabled: false },

    session: {
      expiresIn: SESSION_MAX_AGE,
      // Slide the expiry forward at most once a day of activity.
      updateAge: 60 * 60 * 24,
    },

    advanced: {
      cookiePrefix: AUTH_COOKIE_PREFIX,
      useSecureCookies: options.secureCookies,
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: "lax",
        secure: options.secureCookies,
      },
    },

    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            if (!isAdminEmail(user.email, options.adminEmails)) {
              throw new APIError("FORBIDDEN");
            }
            return { data: user };
          },
        },
      },
    },

    plugins: [
      emailOTP({
        otpLength: OTP_LENGTH,
        expiresIn: OTP_EXPIRY_MINUTES * 60,
        allowedAttempts: OTP_MAX_ATTEMPTS,
        // A leaked Verification table must not hand out live codes.
        storeOTP: "hashed",
        sendVerificationOTP: async ({ email, otp, type }) => {
          if (type !== "sign-in") return;
          if (!isAdminEmail(email, options.adminEmails)) return;
          await options.sendOtp({ email, otp });
        },
      }),
      // Must stay last: it copies Better Auth's Set-Cookie headers onto the
      // Server Action response.
      nextCookies(),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;
