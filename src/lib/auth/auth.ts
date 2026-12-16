import "server-only";

import { prismaAdapter } from "better-auth/adapters/prisma";

import { db } from "@/server/db";

import { getAuthEnv } from "./auth-env";
import { type Auth, createAuth } from "./create-auth";
import { sendOtpEmail } from "./send-otp";

let instance: Auth | undefined;

/**
 * The app's Better Auth instance, built on first use. Lazy because `next build`
 * imports this module with no auth environment, and validating at import time
 * would fail every deploy.
 */
export function getAuth(): Auth {
  if (instance) return instance;

  const env = getAuthEnv();

  instance = createAuth({
    database: prismaAdapter(db, { provider: "postgresql" }),
    secret: env.secret,
    baseURL: env.baseURL,
    adminEmails: env.adminEmails,
    sendOtp: sendOtpEmail,
    secureCookies: process.env.NODE_ENV === "production",
  });

  return instance;
}
