/* eslint-disable no-console */
import { readFile } from "node:fs/promises";

import "dotenv/config";
import { config as loadEnv } from "dotenv";

import { createPrismaClient } from "../src/server/prisma-client";

// Runs outside Next.js. A DATABASE_URL already in the environment wins, so the
// same script can be pointed at another database without editing any file.
loadEnv({ path: ".env.local", override: false, quiet: true });

type PostInput = {
  slug: string;
  titleAr: string;
  titleEn: string;
  excerptAr: string;
  excerptEn: string;
  contentAr: string;
  contentEn: string;
  tags: string[];
  readTimeMinutes: number;
  coverUrl?: string | null;
};

/**
 * Imports blog posts from a JSON file.
 *
 * Keyed on `slug`, so running it twice updates rather than duplicating — safe
 * to re-run after fixing a typo. Posts are created published and visible.
 */
async function main() {
  const file = process.argv[2];
  if (!file) {
    console.error("Usage: tsx scripts/import-posts.ts <posts.json>");
    process.exit(1);
  }

  const posts = JSON.parse(await readFile(file, "utf8")) as PostInput[];
  const db = createPrismaClient();

  const host = /@([^/?]+)/.exec(process.env.DATABASE_URL ?? "")?.[1];
  console.log(`Importing ${posts.length} post(s) into ${host ?? "the database"}.\n`);

  for (const post of posts) {
    const fields = {
      titleAr: post.titleAr,
      titleEn: post.titleEn,
      excerptAr: post.excerptAr,
      excerptEn: post.excerptEn,
      contentAr: post.contentAr,
      contentEn: post.contentEn,
      tags: post.tags,
      readTimeMinutes: post.readTimeMinutes,
      coverUrl: post.coverUrl ?? null,
      isVisible: true,
    };

    const existing = await db.post.findUnique({ where: { slug: post.slug } });

    await db.post.upsert({
      where: { slug: post.slug },
      // An existing post keeps the date it was first published.
      update: fields,
      create: { ...fields, slug: post.slug, publishedAt: new Date() },
    });

    console.log(`  ${existing ? "updated" : "created"}  ${post.slug}`);
  }

  console.log("\nDone.");
  console.log(
    "Writing straight to the database bypasses the cache the dashboard expires,",
  );
  console.log("so the blog page shows them once its cache turns over.");

  await db.$disconnect();
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
