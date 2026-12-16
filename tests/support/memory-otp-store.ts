import type { OtpRequestStore } from "@/lib/auth/otp-request-limit";

/** The same contract as the Postgres store, in memory. */
export function memoryOtpStore(): OtpRequestStore {
  const rows: { email: string; at: Date }[] = [];

  return {
    async listSince(email, since) {
      return rows
        .filter((row) => row.email === email && row.at > since)
        .map((row) => row.at)
        .sort((a, b) => a.getTime() - b.getTime());
    },
    async record(email, at) {
      rows.push({ email, at });
    },
    async prune(before) {
      for (let i = rows.length - 1; i >= 0; i -= 1) {
        if ((rows[i]?.at ?? before) <= before) rows.splice(i, 1);
      }
    },
  };
}
