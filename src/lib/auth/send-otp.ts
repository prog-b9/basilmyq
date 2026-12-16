import "server-only";

import { hasLocale } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";

import { routing } from "@/i18n/routing";
import { OTP_EXPIRY_MINUTES } from "@/lib/constants";
import { pick } from "@/lib/i18n-content";
import { buildOtpEmail } from "@/lib/mail/otp-email";
import { isMailConfigured, sendMail } from "@/lib/mail/send-mail";
import { getSiteSettings } from "@/server/queries/public";

import type { SendOtp } from "./create-auth";

/**
 * Delivers a sign-in code in the language of the page that asked for it.
 *
 * In development without SNDR configured, the code is printed to the server
 * console instead, so signing in locally needs no mail account. Production
 * never takes that path: a missing key there is an error the form reports.
 */
export const sendOtpEmail: SendOtp = async ({ email, otp }) => {
  if (!isMailConfigured() && process.env.NODE_ENV === "development") {
    // eslint-disable-next-line no-console
    console.info(`\n[auth] Sign-in code for ${email}: ${otp}\n`);
    return;
  }

  const requested = await getLocale();
  const locale = hasLocale(routing.locales, requested)
    ? requested
    : routing.defaultLocale;

  const t = await getTranslations({ locale, namespace: "OtpEmail" });
  const settings = await getSiteSettings().catch(() => null);
  const siteName = settings ? pick(settings, "siteName", locale) : "";
  const values = { minutes: OTP_EXPIRY_MINUTES, site: siteName };

  const message = buildOtpEmail(otp, locale, {
    subject: t("subject", values),
    preheader: t("preheader", values),
    heading: t("heading"),
    intro: t("intro", values),
    codeLabel: t("codeLabel"),
    validity: t("validity", values),
    ignore: t("ignore"),
    siteName,
  });

  await sendMail({ to: email, ...message });
};
