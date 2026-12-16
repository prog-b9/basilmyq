import "server-only";

import type { OtpRequestStore } from "@/lib/auth/otp-request-limit";
import { db } from "@/server/db";

/** The OTP request log in Postgres, shared by every serverless instance. */
export const prismaOtpRequestStore: OtpRequestStore = {
  async listSince(email, since) {
    const rows = await db.otpRequest.findMany({
      where: { email, createdAt: { gt: since } },
      orderBy: { createdAt: "asc" },
      select: { createdAt: true },
    });
    return rows.map((row) => row.createdAt);
  },

  async record(email, at) {
    await db.otpRequest.create({ data: { email, createdAt: at } });
  },

  async prune(before) {
    await db.otpRequest.deleteMany({ where: { createdAt: { lte: before } } });
  },
};
