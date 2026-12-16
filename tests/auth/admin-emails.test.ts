import { describe, expect, it } from "vitest";

import { isAdminEmail, parseAdminEmails } from "@/lib/auth/admin-emails";

describe("ADMIN_EMAILS", () => {
  it("splits on commas, trims, lower-cases and de-duplicates", () => {
    expect(parseAdminEmails(" Basil@X.com , b@y.com,,basil@x.com ")).toEqual([
      "basil@x.com",
      "b@y.com",
    ]);
  });

  it("is empty when unset", () => {
    expect(parseAdminEmails(undefined)).toEqual([]);
    expect(parseAdminEmails("")).toEqual([]);
  });

  it("matches case-insensitively and nothing else", () => {
    const admins = parseAdminEmails("basil@x.com");
    expect(isAdminEmail("BASIL@x.com ", admins)).toBe(true);
    expect(isAdminEmail("basil@x.co", admins)).toBe(false);
    expect(isAdminEmail("evil-basil@x.com", admins)).toBe(false);
  });
});
