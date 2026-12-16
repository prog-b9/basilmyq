import "server-only";

import { z } from "zod";

import { SITE_URL } from "@/lib/constants";

import { parseAdminEmails } from "./admin-emails";

/**
 * Better Auth's configuration, validated once, loudly, at first use — never at
 * import time, because `next build` imports every route without these set.
 */
const authEnvSchema = z.object({
  BETTER_AUTH_SECRET: z
    .string("BETTER_AUTH_SECRET is not set.")
    .trim()
    .min(32, "BETTER_AUTH_SECRET must be at least 32 characters."),
  BETTER_AUTH_URL: z.url("BETTER_AUTH_URL must be a full URL.").optional(),
  ADMIN_EMAILS: z
    .string("ADMIN_EMAILS is not set.")
    .transform(parseAdminEmails)
    .pipe(
      z
        .array(z.email("ADMIN_EMAILS holds an invalid address."))
        .min(1, "ADMIN_EMAILS must list at least one address."),
    ),
});

export type AuthEnv = {
  secret: string;
  baseURL: string;
  adminEmails: string[];
};

let cached: AuthEnv | undefined;

export function getAuthEnv(): AuthEnv {
  if (cached) return cached;

  const parsed = authEnvSchema.safeParse({
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
    BETTER_AUTH_URL: process.env.BETTER_AUTH_URL || undefined,
    ADMIN_EMAILS: process.env.ADMIN_EMAILS,
  });

  if (!parsed.success) {
    throw new Error(
      `Invalid auth environment:\n${parsed.error.issues
        .map((issue) => `  - ${issue.message}`)
        .join("\n")}\n\nSee .env.example.`,
    );
  }

  // Preview deployments get a fresh URL each time, so fall back to the one
  // Vercel injects before the production site URL.
  const vercelUrl = process.env.VERCEL_URL;

  cached = {
    secret: parsed.data.BETTER_AUTH_SECRET,
    baseURL:
      parsed.data.BETTER_AUTH_URL ??
      (vercelUrl ? `https://${vercelUrl}` : SITE_URL),
    adminEmails: parsed.data.ADMIN_EMAILS,
  };
  return cached;
}
