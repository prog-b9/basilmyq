import path from "node:path";

import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      // `server-only` throws outside a React Server environment. The tests run
      // server code directly, which is exactly what it guards, so stub it.
      "server-only": path.resolve(
        import.meta.dirname,
        "tests/support/empty.ts",
      ),
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // next-intl imports `next/server` without an extension, which Node's ESM
    // resolver rejects; letting Vite process it resolves the path.
    server: { deps: { inline: ["next-intl"] } },
  },
});
