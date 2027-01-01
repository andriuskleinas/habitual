# Habitual — agent rules

> This file previously carried a generated `nextjs-agent-rules` block warning that
> "this is NOT the Next.js you know" and pointing at `node_modules/next/dist/docs/`.
> That block came from a `create-next-app` run that pulled Next **16**; the project
> was then pinned to Next **15**, where no such directory ships. Following it sent
> agents looking for docs that don't exist. If you re-scaffold and the block comes
> back, check whether it's true before keeping it.

## Stack

Next.js **15.5.x** App Router · React 19 · Tailwind **v4** · shadcn/ui on the
`radix-ui` umbrella dep · Supabase (Postgres + Auth + RLS) · Vercel.

Next 15 is a deliberate pin, not an accident — **do not upgrade to 16 without
asking.** Standard Next 15 App Router conventions apply; there is nothing exotic
here and no bundled docs to consult.

## Conventions that will bite you

- **Server actions are the website's backend.** The only route handlers are
  `src/app/auth/callback/route.ts`, `src/app/api/keepalive/route.ts` (Vercel
  Cron can only make a GET) and the two app-link files in
  `src/app/.well-known/`. Don't add API routes for things an action can do.
- **The phone app talks to Supabase directly**, so a rule that only lives in a
  server action doesn't protect anything. Enforce it in Postgres (RLS, a
  `CHECK`, a trigger or an RPC) and treat the action as friendlier wording.
- **A `"use server"` file may only export async functions.** Exporting a const
  array from one crashes the route at build time; keep constants un-exported or
  move them to a plain module.
- **`.insert().select()` enforces the table's SELECT policy on the new row.** Any
  RLS SELECT policy must be satisfiable from the candidate row's own columns, or
  the `RETURNING` fails with 42501.
- **`public.users` is self-read only** (`users_select_own`). You cannot read another
  person's name, ever, via a normal query — that's what the `SECURITY DEFINER` RPCs
  (`reactions_for_challenge`, `challenge_by_invite`) exist for. Don't join `users`
  hoping to show a buddy's name.
- **Every schema change ships as a migration file.** `supabase/migrations/`
  mirrors the remote project's migration history one-to-one (same versions,
  same SQL). Apply a change with the MCP `apply_migration` tool, then save the
  same SQL in the repo under the version it recorded
  (`select version, name from supabase_migrations.schema_migrations`), so the
  two never drift. Extend `supabase/tests/rls_test.sql` when access rules
  change. Confirm `get_project_url` returns the Habitual project first.
- **`src/lib/challenges.ts` is the single source of truth for challenge scoring.**
  `evaluateChallenge()` works in *periods* (one slot to fill), not calendar days.
  Status is derived on every read, never persisted.
- **Dates are UTC calendar days** (`YYYY-MM-DD`). Always go through `todayISO()` /
  `addDays()` so what gets written and what gets compared agree.
- **Don't remove the keep-alive.** The free-tier project pauses after ~7 days
  of low database activity, and a read-only ping was not enough (it paused
  twice within 5 days of one). `public.keepalive()` writes a heartbeat; it's
  called twice a day by `.github/workflows/supabase-keepalive.yml` and three
  times a day by Vercel Cron (`vercel.json` → `/api/keepalive`). `select * from
  private.heartbeat` shows the last ping and which scheduler sent it.
- Dark mode is class-based, resolved pre-paint by `ThemeScript`. The variant is
  `&:where(.dark, .dark *)` so it also matches `<html>` itself. **It is an
  account feature**: the only control is the picker on `/account`, and with
  nothing stored `ThemeScript` follows the OS *only if a session cookie is
  present*, so anonymous visitors always get light. Don't add a theme toggle to
  a public page.
- **Buttons and the logo are ink, the hues belong to the data** (all in
  `globals.css`). The default `Button` is `bg-foreground`/`text-background`
  (inverts in dark mode); the logo tile takes its surface's text colour.
  Indigo `--primary` is for links, focus rings and navigation; green
  `--success` for check-ins, streaks and progress; amber `--warning` (aliased
  `--cheer` where a cheer, not a warning, is meant) for stakes, nudges and
  milestones; red `--miss` for a missed day. A progress bar is never indigo
  and a button is never green.
- **`--success` / `--warning` fill shapes; `--success-ink` / `--warning-ink` set
  type.** The brand green and amber clear 3:1 (icons, bars, large text) but not
  the 4.5:1 body copy needs. `text-success` on a page background fails contrast —
  use `text-success-ink`. Same for amber, where the gap is much worse.

## The phone app (`mobile/`)

Expo app for iOS and Android with its own `package.json`, React version and
lockfile; see `mobile/AGENTS.md`. Publishing steps are in `docs/app-stores.md`.

- **It imports `src/lib/*` as `@shared/*`** (scoring, validation, report reasons,
  database types). Those files must stay free of `@/` imports, Next and the DOM.
  `src/lib/invite.ts` isn't shareable for that reason.
- **Old app versions stay installed for months.** Don't rename or drop a
  column, RPC or argument the app uses; add a new one instead.
- **Anything one person writes and another reads** needs a report and a block
  option next to it on both clients, and the wording trigger in the database.
  Both stores require it.
- **New personal data, SDK or permission?** Update `/privacy`, the privacy
  manifest in `mobile/app.config.ts` and the store answers in
  `docs/app-stores.md` together.
- `src/lib/app-ids.ts` and `mobile/app.config.ts` hold the same bundle id.

## Working here

- `npm run dev` via the preview tooling — never a bare shell. After any
  `npm install`, clear `.next` and restart, or the client bundle silently breaks
  while `npm run build` stays green.
- Don't run `npm run build` against a live dev server; they share `.next`.
- Verify with `npm run typecheck`, `npm run lint` and `npm test` before calling
  anything done (plus `npm run test:db` after schema changes). CI
  (`.github/workflows/ci.yml`) runs all four plus a build.
- `npm test` is Node's built-in runner over `src/**/*.test.ts` (type stripping,
  Node 22.18+). Test files import with the `.ts` extension, which is why
  `tsconfig.json` sets `allowImportingTsExtensions`. Pin `today` in every case.
