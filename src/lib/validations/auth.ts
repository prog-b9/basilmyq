import { z } from "zod";

import { OTP_LENGTH } from "@/lib/constants";

/**
 * Shared by the two-step login form and its Server Actions — one source of
 * truth. The email is trimmed but never lower-cased here: the allowlist and
 * Better Auth normalise it themselves.
 */
export const requestOtpSchema = z.object({
  email: z.string().trim().pipe(z.email()),
});

export const verifyOtpSchema = requestOtpSchema.extend({
  code: z.string().trim().length(OTP_LENGTH).regex(/^\d+$/),
});

export type RequestOtpInput = z.infer<typeof requestOtpSchema>;
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;
