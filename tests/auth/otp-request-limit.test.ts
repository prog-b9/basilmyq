import { describe, expect, it } from "vitest";

import { consumeOtpRequest } from "@/lib/auth/otp-request-limit";
import { OTP_REQUEST_LIMIT, OTP_REQUEST_WINDOW_MINUTES } from "@/lib/constants";

import { memoryOtpStore as memoryStore } from "../support/memory-otp-store";

const MINUTE = 60 * 1000;
const start = new Date("2026-12-16T10:00:00Z");
const at = (minutes: number) => new Date(start.getTime() + minutes * MINUTE);

describe(`${OTP_REQUEST_LIMIT} code requests per email per ${OTP_REQUEST_WINDOW_MINUTES} minutes`, () => {
  it("allows the limit, then refuses with the time until the window reopens", async () => {
    const store = memoryStore();

    for (let i = 0; i < OTP_REQUEST_LIMIT; i += 1) {
      expect(await consumeOtpRequest("a@x.com", store, at(i))).toEqual({
        allowed: true,
      });
    }

    const refused = await consumeOtpRequest("a@x.com", store, at(3));
    expect(refused).toEqual({
      allowed: false,
      retryAfterSeconds: (OTP_REQUEST_WINDOW_MINUTES - 3) * 60,
    });
  });

  it("does not count refused requests against the window", async () => {
    const store = memoryStore();
    for (let i = 0; i < OTP_REQUEST_LIMIT + 5; i += 1) {
      await consumeOtpRequest("a@x.com", store, at(0));
    }

    expect((await store.listSince("a@x.com", at(-1))).length).toBe(
      OTP_REQUEST_LIMIT,
    );
  });

  it("allows again once the oldest request leaves the window", async () => {
    const store = memoryStore();
    for (let i = 0; i < OTP_REQUEST_LIMIT; i += 1) {
      await consumeOtpRequest("a@x.com", store, at(i));
    }

    expect(
      await consumeOtpRequest("a@x.com", store, at(OTP_REQUEST_WINDOW_MINUTES)),
    ).toEqual({ allowed: true });
  });

  it("counts each email separately, ignoring letter case", async () => {
    const store = memoryStore();
    for (let i = 0; i < OTP_REQUEST_LIMIT; i += 1) {
      await consumeOtpRequest("A@X.com", store, at(0));
    }

    expect((await consumeOtpRequest("a@x.COM", store, at(1))).allowed).toBe(
      false,
    );
    expect((await consumeOtpRequest("b@x.com", store, at(1))).allowed).toBe(
      true,
    );
  });
});
