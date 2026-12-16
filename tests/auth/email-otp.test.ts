import { afterEach, describe, expect, it, vi } from "vitest";

import { resolveAdminSession } from "@/lib/auth/admin-session";
import {
  OTP_EXPIRY_MINUTES,
  OTP_LENGTH,
  OTP_MAX_ATTEMPTS,
  SESSION_MAX_AGE,
} from "@/lib/constants";

import {
  ADMIN,
  OUTSIDER,
  createTestAuth,
  errorCodeOf,
} from "../support/test-auth";

afterEach(() => {
  vi.useRealTimers();
});

describe("allowlist", () => {
  it("never sends a code to an email outside ADMIN_EMAILS", async () => {
    const { requestCode, sent } = createTestAuth();

    expect(await requestCode(OUTSIDER)).toBeUndefined();
    expect(sent).toHaveLength(0);
  });

  it("sends a six-digit code to an admin, matching case-insensitively", async () => {
    const { requestCode } = createTestAuth();

    const code = await requestCode("Admin@Example.COM");
    expect(code).toMatch(new RegExp(`^\\d{${OTP_LENGTH}}$`));
  });

  it("refuses to create an account for an outsider", async () => {
    const { auth } = createTestAuth();
    const context = await auth.$context;

    await expect(
      context.internalAdapter.createUser(
        { email: OUTSIDER, name: "", emailVerified: true },
        // The same provisioning source the email-OTP sign-in route passes.
        { method: "email-otp" },
      ),
    ).rejects.toThrow();
  });

  it("rejects any code for an outsider", async () => {
    const { auth } = createTestAuth();
    await auth.api.sendVerificationOTP({
      body: { email: OUTSIDER, type: "sign-in" },
    });

    const result = await errorCodeOf(
      auth.api.signInEmailOTP({ body: { email: OUTSIDER, otp: "123456" } }),
    );
    expect(result).not.toBe("resolved");
  });

  it("drops a session once its email leaves the allowlist", async () => {
    const { auth, requestCode } = createTestAuth();
    const code = await requestCode(ADMIN);

    const { headers } = await auth.api.signInEmailOTP({
      body: { email: ADMIN, otp: code ?? "" },
      returnHeaders: true,
    });
    const cookie = headers.get("set-cookie")?.split(";")[0] ?? "";
    const request = new Headers({ cookie });

    expect(await resolveAdminSession(auth, request, [ADMIN])).toMatchObject({
      email: ADMIN,
    });
    expect(await resolveAdminSession(auth, request, [])).toBeNull();
  });
});

describe("code lifecycle", () => {
  it("signs an admin in with the code that was sent", async () => {
    const { auth, requestCode } = createTestAuth();
    const code = await requestCode(ADMIN);

    const result = await auth.api.signInEmailOTP({
      body: { email: ADMIN, otp: code ?? "" },
    });
    expect(result.user.email).toBe(ADMIN);
  });

  it("rejects an expired code", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const { auth, requestCode } = createTestAuth();
    const code = await requestCode(ADMIN);

    vi.setSystemTime(Date.now() + (OTP_EXPIRY_MINUTES * 60 + 1) * 1000);

    expect(
      await errorCodeOf(
        auth.api.signInEmailOTP({ body: { email: ADMIN, otp: code ?? "" } }),
      ),
    ).toBe("OTP_EXPIRED");
  });

  it("still accepts a code just before it expires", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const { auth, requestCode } = createTestAuth();
    const code = await requestCode(ADMIN);

    vi.setSystemTime(Date.now() + (OTP_EXPIRY_MINUTES * 60 - 5) * 1000);

    expect(
      await errorCodeOf(
        auth.api.signInEmailOTP({ body: { email: ADMIN, otp: code ?? "" } }),
      ),
    ).toBe("resolved");
  });

  it("accepts a code only once", async () => {
    const { auth, requestCode } = createTestAuth();
    const code = await requestCode(ADMIN);
    const body = { email: ADMIN, otp: code ?? "" };

    expect(await errorCodeOf(auth.api.signInEmailOTP({ body }))).toBe(
      "resolved",
    );
    expect(await errorCodeOf(auth.api.signInEmailOTP({ body }))).toBe(
      "INVALID_OTP",
    );
  });

  it(`destroys a code after ${OTP_MAX_ATTEMPTS} wrong guesses`, async () => {
    const { auth, requestCode, wrongCodeFor } = createTestAuth();
    const code = await requestCode(ADMIN);
    const wrong = wrongCodeFor(code ?? "");

    for (let attempt = 1; attempt <= OTP_MAX_ATTEMPTS; attempt += 1) {
      expect(
        await errorCodeOf(
          auth.api.signInEmailOTP({ body: { email: ADMIN, otp: wrong } }),
        ),
      ).toBe("INVALID_OTP");
    }

    // Even the right code no longer works.
    expect(
      await errorCodeOf(
        auth.api.signInEmailOTP({ body: { email: ADMIN, otp: code ?? "" } }),
      ),
    ).toBe("TOO_MANY_ATTEMPTS");
  });

  it("lets the right code through after fewer wrong guesses", async () => {
    const { auth, requestCode, wrongCodeFor } = createTestAuth();
    const code = await requestCode(ADMIN);
    const wrong = wrongCodeFor(code ?? "");

    for (let attempt = 1; attempt < OTP_MAX_ATTEMPTS; attempt += 1) {
      await errorCodeOf(
        auth.api.signInEmailOTP({ body: { email: ADMIN, otp: wrong } }),
      );
    }

    expect(
      await errorCodeOf(
        auth.api.signInEmailOTP({ body: { email: ADMIN, otp: code ?? "" } }),
      ),
    ).toBe("resolved");
  });
});

describe("session cookie", () => {
  it("is httpOnly, sameSite=lax, secure in production, and lasts 7 days", async () => {
    const { auth, requestCode } = createTestAuth({ secureCookies: true });
    const code = await requestCode(ADMIN);

    const { headers } = await auth.api.signInEmailOTP({
      body: { email: ADMIN, otp: code ?? "" },
      returnHeaders: true,
    });
    const cookie = headers.get("set-cookie") ?? "";

    expect(cookie).toMatch(/basilmyq\.session_token=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Secure/i);
    expect(cookie).toContain(`Max-Age=${SESSION_MAX_AGE}`);
  });

  it("is not marked Secure in development", async () => {
    const { auth, requestCode } = createTestAuth({ secureCookies: false });
    const code = await requestCode(ADMIN);

    const { headers } = await auth.api.signInEmailOTP({
      body: { email: ADMIN, otp: code ?? "" },
      returnHeaders: true,
    });

    expect(headers.get("set-cookie") ?? "").not.toMatch(/;\s*Secure/i);
  });
});
