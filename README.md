# basilmyq.com

Personal portfolio and full CMS for [basilmyq.com](https://basilmyq.com).

Built with Next.js 16 (App Router, Turbopack, React 19), TypeScript in strict mode,
Tailwind CSS v4, shadcn/ui, Prisma + PostgreSQL, and `next-intl` with Arabic (default)
and English, both fully bidirectional.

The engineering rules that govern every change live in [`AGENTS.md`](./AGENTS.md).
The full specification lives in [`SPEC.md`](./SPEC.md).

## Getting started

```bash
cp .env.example .env.local   # then fill in the values
npm install
npm run dev
```

The site is served from `/ar` and `/en`; `/` redirects to the default locale.

### Admin access

Sign-in is passwordless: [Better Auth](https://better-auth.com) emails a six-digit code,
and only the addresses in `ADMIN_EMAILS` can receive one. In `.env.local`, set
`BETTER_AUTH_SECRET` (`openssl rand -base64 32`) and `ADMIN_EMAILS`, then apply the
migrations. Leave `SNDR_API_KEY` empty and the code is printed in the terminal running
`npm run dev` instead of being emailed. The dashboard lives at `/ar/dashboard` and
`/en/dashboard`.

```bash
npm run test   # Vitest: the allowlist, code expiry and reuse, the limits, route protection
```

### Database

Set `DATABASE_URL` in `.env.local`, then:

```bash
npm run db:push    # create the tables
npm run db:seed    # load starter content
npm run db:studio  # browse it
```

> **The seed is sample data, not a CV.** Every employer, client, credential and
> testimonial in `prisma/seed.ts` is a deliberately generic placeholder — no quote was
> said by anyone and nothing is attributed to a real company or person. It exists only to
> give the dashboard realistically shaped rows. Replace all of it from the dashboard once
> Phase 4 is in place.

## Scripts

| Script               | Purpose                                    |
| -------------------- | ------------------------------------------ |
| `npm run dev`        | Development server                         |
| `npm run build`      | Production build                           |
| `npm run start`      | Serve the production build                 |
| `npm run typecheck`  | `tsc --noEmit`                             |
| `npm run lint`       | ESLint                                     |
| `npm run format`     | Prettier write                             |
| `npm run db:push`    | Push the Prisma schema to the database     |
| `npm run db:migrate` | Create and apply a migration (development) |
| `npm run db:deploy`  | Apply migrations (production)              |
| `npm run db:seed`    | Seed the database                          |
| `npm run db:studio`  | Prisma Studio                              |

Before finishing any phase: `npm run typecheck && npm run lint && npm run build`.

## Measured Lighthouse scores

Run against `next start` on localhost, mobile preset, default simulated
throttling (1.6 Mbps, 4× CPU):

| Page              | Performance | Accessibility | Best practices | SEO |
| ----------------- | ----------- | ------------- | -------------- | --- |
| `/ar` (home)      | 88          | 100           | 100            | 92  |
| `/en/blog/[slug]` | 94          | 100           | 100            | 92  |

Two caveats worth knowing before reading those numbers:

- **SEO is 92 only on localhost.** The single failing audit is `canonical`,
  because the canonical URL points at `basilmyq.com` while the page is served
  from `localhost`. It scores 100 once deployed to the real domain.
- **The home page's real LCP is ~156 ms** (Lighthouse's own breakdown: 19 ms to
  first byte, 137 ms render delay). The 3.9 s figure behind the 88 is the
  simulated projection onto a slow-4G phone, where the framework's JavaScript
  baseline dominates. Reaching 95 there means cutting that baseline further, not
  fixing a slow page.

## Shared components

Every dashboard module is built from `src/components/shared/` and contributes only column
definitions, a Zod schema and a list of fields — `CrudModule` supplies the table, the
create/edit sheet, the row and bulk actions and the toasts. If a module needs new UI code,
the gap belongs in `shared/`.

Writes go through one place: `src/server/actions/content.ts` resolves the target model
through `src/server/content-registry.ts`, so an unknown entity name can never reach the
database and every action starts with `requireAuth()`.

## Build phases

- [x] **Phase 0** — Foundation: design system, theming, i18n + RTL, tooling
- [x] **Phase 1** — Database schema and seed
- [x] **Phase 2** — Single-admin authentication
- [x] **Phase 3** — Shared component engine (`DataTable`, `PageShell`, `FormSheet`, …)
- [x] **Phase 4** — Dashboard modules
- [x] **Phase 5** — Public site
- [x] **Phase 6** — SEO, performance, accessibility
- [ ] **Phase 7** — Deployment to Coolify
