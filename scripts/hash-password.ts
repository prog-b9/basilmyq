/* eslint-disable no-console */
import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

import bcrypt from "bcryptjs";

const BCRYPT_ROUNDS = 12;

/**
 * Generates the two secrets the single-admin login needs. The plaintext
 * password is never written anywhere — only its bcrypt hash is printed.
 */
async function main() {
  const rl = createInterface({ input: stdin, output: stdout });
  const password = (await rl.question("Admin password: ")).trim();
  rl.close();

  if (password.length < 12) {
    console.error("\nRefusing: use at least 12 characters.");
    process.exitCode = 1;
    return;
  }

  const hash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  const secret = randomBytes(32).toString("base64");

  // Next.js runs env files through dotenv-expand, so an unescaped `$2b$12$…`
  // is read as three empty variables and the hash arrives as "". Escaping each
  // `$` is what makes it survive the load. A hosting dashboard (Vercel,
  // Coolify) stores values verbatim instead, so it gets the raw form.
  const escapedHash = hash.replaceAll("$", "\\$");

  console.log("\n── .env.local (paste both lines as they are) ──\n");
  console.log(`ADMIN_PASSWORD_HASH='${escapedHash}'`);
  console.log(`AUTH_SECRET='${secret}'`);

  console.log("\n── Vercel / Coolify (paste each value as it is) ──\n");
  console.log("ADMIN_PASSWORD_HASH");
  console.log(`  ${hash}`);
  console.log("AUTH_SECRET");
  console.log(`  ${secret}\n`);
}

void main();
