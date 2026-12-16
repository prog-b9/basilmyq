"use server";

import { headers } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { isAPIError } from "better-auth/api";

// next-intl's redirect keeps the locale prefix on the target route.
import { redirect } from "@/i18n/navigation";

import { isAdminEmail } from "@/lib/auth/admin-emails";
import { getAuth } from "@/lib/auth/auth";
import { getAuthEnv } from "@/lib/auth/auth-env";
import { consumeOtpRequest } from "@/lib/auth/otp-request-limit";
import { requestOtpSchema, verifyOtpSchema } from "@/lib/validations/auth";
import { fieldErrorsFrom } from "@/server/field-errors";
import { prismaOtpRequestStore } from "@/server/otp-request-store";

import type { ActionResult } from "./content";

/**
 * Sending a real email takes a few hundred milliseconds; answering an outsider
 * takes none. Padding every request to the same floor keeps the response time
 * from revealing which addresses are admins.
 */
const REQUEST_OTP_MIN_MS = 1_500;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Step one: ask for a sign-in code. The answer is identical whether or not the
 * email is allowed — only an admin is ever sent a code.
 */
export async function requestOtp(input: unknown): Promise<ActionResult> {
  const startedAt = Date.now();
  const result = await requestOtpUnpadded(input);
  await wait(REQUEST_OTP_MIN_MS - (Date.now() - startedAt));
  return result;
}

async function requestOtpUnpadded(input: unknown): Promise<ActionResult> {
  const t = await getTranslations("Login");

  const parsed = requestOtpSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      fieldErrors: await fieldErrorsFrom(parsed.error.issues),
    };
  }

  const { email } = parsed.data;

  const decision = await consumeOtpRequest(email, prismaOtpRequestStore);
  if (!decision.allowed) {
    return {
      ok: false,
      message: t("tooManyRequests", {
        minutes: Math.ceil(decision.retryAfterSeconds / 60),
      }),
    };
  }

  if (!isAdminEmail(email, getAuthEnv().adminEmails)) {
    return { ok: true, message: t("codeSent") };
  }

  try {
    await getAuth().api.sendVerificationOTP({
      body: { email, type: "sign-in" },
      headers: await headers(),
    });
  } catch (error) {
    // The provider's message only — never the address or the code.
    console.error(
      "[auth] sign-in code delivery failed:",
      error instanceof Error ? error.message : "unknown error",
    );
    return { ok: false, message: t("sendFailed") };
  }

  return { ok: true, message: t("codeSent") };
}

/**
 * Step two: exchange the code for a session. Better Auth enforces the expiry,
 * single use and the attempt limit; `nextCookies` writes the session cookie
 * onto this action's response.
 */
export async function verifyOtp(input: unknown): Promise<ActionResult> {
  const t = await getTranslations("Login");

  const parsed = verifyOtpSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      fieldErrors: await fieldErrorsFrom(parsed.error.issues),
    };
  }

  const { email, code } = parsed.data;

  // An outsider never received a code, so any guess is simply wrong.
  if (!isAdminEmail(email, getAuthEnv().adminEmails)) {
    return { ok: false, message: t("invalidCode") };
  }

  try {
    await getAuth().api.signInEmailOTP({
      body: { email, otp: code },
      headers: await headers(),
    });
  } catch (error) {
    const tooMany =
      isAPIError(error) && error.body?.code === "TOO_MANY_ATTEMPTS";
    return {
      ok: false,
      message: tooMany ? t("tooManyAttempts") : t("invalidCode"),
    };
  }

  return { ok: true, message: t("signedIn") };
}

export async function logout(): Promise<void> {
  try {
    await getAuth().api.signOut({ headers: await headers() });
  } catch {
    // Already signed out, or the session row is gone — either way, done.
  }

  const locale = await getLocale();
  redirect({ href: "/login", locale });
}
