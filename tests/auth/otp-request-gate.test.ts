import { describe, expect, it } from "vitest";

import { gateOtpRequest } from "@/lib/auth/otp-request-gate";
import { OTP_REQUEST_LIMIT } from "@/lib/constants";

import { memoryOtpStore } from "../support/memory-otp-store";

const ADMINS = ["admin@example.com"];
const now = new Date("2026-12-16T10:00:00Z");

describe("requesting a sign-in code", () => {
  it("allows an admin, matching case-insensitively", async () => {
    expect(
      await gateOtpRequest("Admin@Example.com", ADMINS, memoryOtpStore(), now),
    ).toEqual({ status: "allowed" });
  });

  it("tells an outsider the email is not authorised", async () => {
    expect(
      await gateOtpRequest(
        "someone@example.com",
        ADMINS,
        memoryOtpStore(),
        now,
      ),
    ).toEqual({ status: "unauthorized" });
  });

  it("still rate-limits an outsider probing the allowlist", async () => {
    const store = memoryOtpStore();

    for (let i = 0; i < OTP_REQUEST_LIMIT; i += 1) {
      expect(
        (await gateOtpRequest("someone@example.com", ADMINS, store, now))
          .status,
      ).toBe("unauthorized");
    }

    expect(
      (await gateOtpRequest("someone@example.com", ADMINS, store, now)).status,
    ).toBe("rate-limited");
  });

  it("counts an admin's requests against the same limit", async () => {
    const store = memoryOtpStore();
    for (let i = 0; i < OTP_REQUEST_LIMIT; i += 1) {
      await gateOtpRequest("admin@example.com", ADMINS, store, now);
    }

    expect(
      (await gateOtpRequest("admin@example.com", ADMINS, store, now)).status,
    ).toBe("rate-limited");
  });
});
