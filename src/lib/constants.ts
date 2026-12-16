export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://basilmyq.com";

export const SITE_DOMAIN = "basilmyq.com";

/** Admin session lifetime in seconds — 7 days. */
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7;

/** Prefix for Better Auth's cookies: `basilmyq.session_token`, … */
export const AUTH_COOKIE_PREFIX = "basilmyq";

/** Email OTP sign-in. */
export const OTP_LENGTH = 6;
export const OTP_EXPIRY_MINUTES = 10;
/** Wrong guesses allowed against one code before it is destroyed. */
export const OTP_MAX_ATTEMPTS = 5;
/** Codes one email may request inside the window below. */
export const OTP_REQUEST_LIMIT = 3;
export const OTP_REQUEST_WINDOW_MINUTES = 10;
