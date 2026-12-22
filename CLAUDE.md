# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

Next.js 16.4 is newer than most training data. Before using a Next.js API, read its guide in
`node_modules/next/dist/docs/` (as AGENTS.md says). Cache Components is on, which changes the
rules below.

## Commands
```bash
npm run dev          # http://localhost:3000, uses JAVA_API_BASE_URL from .env.development
npm run build        # production build (.next/standalone)
npm run lint
npm run typecheck    # next typegen + tsc (generates PageProps/LayoutProps route types)
npm test             # vitest run
npx vitest run src/lib/java-api.test.ts -t "encodes"   # one file / one test
```
Run the production build like the container does:
```bash
cp -r .next/static .next/standalone/.next/
PORT=3000 JAVA_API_BASE_URL=https://ubuntu-microk8s.curryware.org/java node .next/standalone/server.js
```

Container image (Podman machine `curryware-podman`):
```bash
podman build --platform linux/arm64 -t curryware-front-end:local .    # native on Apple silicon
podman run --rm -p 3000:3000 --add-host ubuntu-microk8s.curryware.org:98.243.101.177 \
  -e JAVA_API_BASE_URL=https://ubuntu-microk8s.curryware.org/java curryware-front-end:local
```
- Build locally for arm64: an emulated `--platform linux/amd64` build segfaults in QEMU at the
  end of `next build`. CI builds amd64 natively on GitHub's runners.
- Inside the Podman VM the hostname resolves to the node's LAN IP and the connection is
  refused, hence `--add-host` with the public IP.

## Architecture
- Next.js App Router + TypeScript + Tailwind CSS 4. Replaces the old Python/Flask front-end
  (still in git history on `master` before the rewrite).
- All data comes from `curryware-java-api-server` through the typed client in
  `src/lib/java-api.ts`. It runs server-side only and reads `JAVA_API_BASE_URL`:
  the internal Service `http://curryware-java-api-server-service:8080` in the cluster, the
  public `/java` ingress route locally. Every endpoint is under `/v1/...`.
- Pages: `/` lists the leagues of one season: the newest by default, or `?season=YYYY` picked
  from a dropdown (`src/components/season-select.tsx`, the app's only client component;
  `src/lib/season-filter.ts`). A league has four tabs (`src/components/league-tabs.tsx`;
  each page passes its own `active` tab, so no client hook is needed):
  - `/leagues/[leagueKey]` (Overview): teams and recent transactions.
  - `/leagues/[leagueKey]/best-available`: `/v1/player_info/get_best_available`, with
    `?position=QB|RB|WR|TE` and `?sort=per_game` as plain links (`src/lib/best-available-filters.ts`).
    The Java API's 404 message (e.g. no stats for a 2025 league) is shown as an empty state.
    It always sends `excludeOut=true` (hides players Out on their team's latest final injury
    report or on IR/reserve; the summary shows how many) and `recentWeeks=3` for the
    "Last 3 weeks" columns (`RECENT_WEEKS` in the page).
    `?view=trending` switches to the Trending view (`/v1/player_info/get_trending_available`,
    `src/components/trending-table.tsx`): each player's last game and last 3 games *played*
    against their season per-game average, for points and for usage (carries for RBs, targets
    for WRs/TEs, from `usageFor` in `src/lib/trending.ts`). Its sorts are
    `points_3|points_1|usage_3|usage_1`; `sort` is parsed per view, and switching views keeps
    the position and resets the sort (`withView`).
    The points group also shows the season standard deviation and "Unusual weeks": games 2+
    standard deviations above (green) or below (red) the player's season average, from the API.
  - `/leagues/[leagueKey]/injuries`: `/v1/injury_report/get_out_changes` (players who went onto
    or came off injury-report Out in the last two final report weeks, with waiver availability),
    grouped by week. `?direction=on|off` filters on the page (`src/lib/injury-filters.ts`).
  - `/leagues/[leagueKey]/draft`: `/v1/draft/get_draft_analysis` (the draft judged by what its
    picks have scored, refreshed by the Tuesday CronJobs): the league-wide 3 best and 3 worst
    picks by surplus (value over replacement − what the draft slot returned on average), the
    teams ranked by total surplus, and one team's picks: `?team=<team key>` from the team
    links, else the account's own team (`myTeam`, marked "You"), else the top team
    (`src/lib/draft-analysis.ts`). A "How picks are scored" note explains the columns. The
    Java API's 404 message (no draft or no weekly points loaded) is shown as an empty state.
    Draft players are Yahoo ids with no GSIS id, so names don't link to the player page.
  - `/leagues/[leagueKey]/players/[gsisId]` (not a tab): `/v1/player_info/get_player_season`.
    Player names on Best available and Injuries link here (`playerHref` in
    `src/lib/player-season.ts`) with `?from=<tab>`, which highlights that tab and adds a back
    link. Shows a week-by-week table (game status, injury report, league points, box score by
    position), and a note listing the weeks the player was Out, games missed, and current IR.
    Keyed by nflverse GSIS id, not Yahoo id. Players off the nflverse rosters (released, kickers)
    have `onRoster=false`: the page says no stats are loaded and shows the injury history only.
    Best available shows a plain name when an older Java API build doesn't send `gsisId`.
  API routes: `/api/health` (probes), `/api/throw-error` (Datadog demo).

## Rules that come from Cache Components (`cacheComponents: true`)
- Any uncached data access (a Java API `fetch`, `params`, `searchParams`, `cookies()`,
  `headers()`) must be inside a `<Suspense>` boundary, or the build fails with a
  blocking-route error. Pages pass the `params` promise into components inside `<Suspense>`
  instead of awaiting it at the top level.
- Call `await connection()` before reading `process.env` so the value is read per request,
  not baked in at build time. Only `NEXT_PUBLIC_*` variables reach the browser, and those
  are inlined at build.
- Section components catch Java API errors and render `ApiErrorNotice`, so one failing
  section doesn't take down the page.
- Because pages stream, `notFound()` inside `<Suspense>` renders the 404 UI but the HTTP
  status is already 200.

## Datadog
- **APM:** nothing in code. Single-step instrumentation injects the Node tracer in the
  cluster (Deployment annotation `admission.datadoghq.com/js-lib.version`). `dd-trace` and
  `pino` are in Next.js's default `serverExternalPackages`, so the tracer can hook them.
- **Logs:** `src/lib/logger.ts` (pino) writes one JSON object per line to stdout with
  `message`, string `level`, `timestamp`, `service` and `error.kind/message/stack/cause`.
  With `DD_LOGS_INJECTION=true` the tracer adds `dd.trace_id`/`dd.span_id`.
  `src/instrumentation.ts` (`onRequestError`) logs every unhandled server error.
- **RUM:** `src/instrumentation-client.ts`, service `curryware-front-end-js`, configured from
  `NEXT_PUBLIC_DD_*` in `.env.production` (public app id + browser client token) and the
  `DD_VERSION` build arg. Off in `npm run dev`. `allowedTracingUrls` covers the app's own
  origin, linking RUM views to the server's APM traces.
- Your Mac may have `DD_SERVICE` set globally; the logger uses it when present.

## Data notes
- Team data exists only for the 2025 leagues (`461.l.*`); other leagues show an empty state.
- The Java API has no standings endpoint yet (the `team_weekly_standings` table exists).

## Deployment
- `build-actions.yml` (push to `master` only) builds the image, pushes
  `scotcurry4/curryware-front-end:<run>` and bumps the tag in `scotcurry/k8s-manifests`;
  Argo CD auto-syncs it to production. Never make it run on branches.
- `ci.yml` runs lint, typecheck, tests and build on every other branch and PR, with no deploy.
- Use `[skip ci]` in commit messages for changes that should not build/deploy from `master`.

## Dependencies
Installs go through a supply-chain firewall (SCFW) that blocks packages with OSV advisories.
Check the current version first (`npm view <pkg> version`) and pin it exactly; older majors
are often blocked.

npm bug (npm/cli#4828): `npm install <pkg>` into an existing tree can drop the platform
packages of optional native deps from `package-lock.json` (e.g. all `@rolldown/binding-*`),
which breaks Vitest locally and `npm ci` in CI. After adding a package, check
`grep -c '"node_modules/@rolldown/binding-' package-lock.json` (expect 16). If they are
gone, regenerate: `rm -rf node_modules package-lock.json && npm install`.
