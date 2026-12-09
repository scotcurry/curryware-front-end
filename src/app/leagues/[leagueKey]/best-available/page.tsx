import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ApiErrorNotice } from "@/components/api-error-notice";
import { LeagueHeader, LeagueHeaderFallback } from "@/components/league-header";
import { LeagueTabs, LeagueTabsFallback } from "@/components/league-tabs";
import { PlayerCell } from "@/components/player-cell";
import { TrendingTable } from "@/components/trending-table";
import {
  type BestAvailableFilters,
  filtersHref,
  parseFilters,
  withView,
} from "@/lib/best-available-filters";
import {
  BEST_AVAILABLE_POSITIONS,
  type BestAvailableResponse,
  type BestAvailableSort,
  getBestAvailable,
  getTrendingAvailable,
  JavaApiError,
  TRENDING_SORTS,
  type TrendingAvailableResponse,
} from "@/lib/java-api";
import { parseLeagueKey } from "@/lib/league-key";
import { leagueKeyFrom } from "@/lib/league-route";
import { TRENDING_SORT_LABELS } from "@/lib/trending";

export const metadata: Metadata = { title: "Best available" };

/** Weeks in the "Last N weeks" columns. */
const RECENT_WEEKS = 3;

type Props = PageProps<"/leagues/[leagueKey]/best-available">;

// `params` and `searchParams` are request-time data, so they are only read inside
// <Suspense>; the page shell is prerendered.
export default function BestAvailablePage(props: Props) {
  return (
    <div className="space-y-8">
      <div className="space-y-6">
        <Suspense fallback={<LeagueHeaderFallback />}>
          <LeagueHeader params={props.params} />
        </Suspense>
        <Suspense fallback={<LeagueTabsFallback active="best-available" />}>
          <LeagueTabs params={props.params} active="best-available" />
        </Suspense>
      </div>

      <Suspense
        fallback={
          <p className="text-zinc-500">Loading best available players…</p>
        }
      >
        <BestAvailable
          params={props.params}
          searchParams={props.searchParams}
        />
      </Suspense>
    </div>
  );
}

async function BestAvailable({
  params,
  searchParams,
}: Pick<Props, "params" | "searchParams">) {
  const leagueKey = await leagueKeyFrom(params);
  const filters = parseFilters(await searchParams);
  await connection();

  const { gameId, leagueId } = parseLeagueKey(leagueKey);
  if (filters.view === "trending") {
    return (
      <Trending
        leagueKey={leagueKey}
        gameId={gameId}
        leagueId={leagueId}
        filters={filters}
      />
    );
  }
  let result: BestAvailableResponse;
  try {
    result = await getBestAvailable(gameId, leagueId, {
      position: filters.position,
      sort: filters.sort,
      recentWeeks: RECENT_WEEKS,
      excludeOut: true,
    });
  } catch (error) {
    if (error instanceof JavaApiError && error.status === 404) {
      return (
        <div className="space-y-4">
          <Filters leagueKey={leagueKey} filters={filters} />
          <p className="text-zinc-500">
            {error.detail ??
              "Best available players aren't loaded for this league."}
          </p>
        </div>
      );
    }
    return <ApiErrorNotice what="best available players" error={error} />;
  }

  return (
    <div className="space-y-4">
      <Filters leagueKey={leagueKey} filters={filters} />
      <Summary result={result} />
      {result.players.length === 0 ? (
        <p className="text-zinc-500">
          No available players with stats match these filters, leaving out
          players who are Out.
        </p>
      ) : (
        <PlayersTable
          leagueKey={leagueKey}
          result={result}
          sort={filters.sort}
        />
      )}
    </div>
  );
}

async function Trending({
  leagueKey,
  gameId,
  leagueId,
  filters,
}: {
  leagueKey: string;
  gameId: number;
  leagueId: number;
  filters: Extract<BestAvailableFilters, { view: "trending" }>;
}) {
  let result: TrendingAvailableResponse;
  try {
    result = await getTrendingAvailable(gameId, leagueId, {
      position: filters.position,
      sort: filters.sort,
      excludeOut: true,
    });
  } catch (error) {
    if (error instanceof JavaApiError && error.status === 404) {
      return (
        <div className="space-y-4">
          <Filters leagueKey={leagueKey} filters={filters} />
          <p className="text-zinc-500">
            {error.detail ?? "Trending players aren't loaded for this league."}
          </p>
        </div>
      );
    }
    return <ApiErrorNotice what="trending players" error={error} />;
  }

  return (
    <div className="space-y-4">
      <Filters leagueKey={leagueKey} filters={filters} />
      <TrendingSummary result={result} />
      {result.players.length === 0 ? (
        <p className="text-zinc-500">
          No available players match these filters: they need at least{" "}
          {result.minGames} games and a game since week {result.activeFromWeek},
          leaving out players who are Out.
        </p>
      ) : (
        <TrendingTable
          leagueKey={leagueKey}
          result={result}
          sort={filters.sort}
        />
      )}
    </div>
  );
}

const POINTS_SORT_LABELS: Record<BestAvailableSort, string> = {
  total: "Total points",
  per_game: "Per game",
};

function Filters({
  leagueKey,
  filters,
}: {
  leagueKey: string;
  filters: BestAvailableFilters;
}) {
  const positions = [undefined, ...BEST_AVAILABLE_POSITIONS];
  const sorts: { href: string; selected: boolean; label: string }[] =
    filters.view === "trending"
      ? TRENDING_SORTS.map((sort) => ({
          href: filtersHref(leagueKey, { ...filters, sort }),
          selected: filters.sort === sort,
          label: TRENDING_SORT_LABELS[sort],
        }))
      : (["total", "per_game"] as const).map((sort) => ({
          href: filtersHref(leagueKey, { ...filters, sort }),
          selected: filters.sort === sort,
          label: POINTS_SORT_LABELS[sort],
        }));
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
      <FilterGroup label="View">
        <FilterLink
          href={filtersHref(leagueKey, withView(filters, "points"))}
          selected={filters.view === "points"}
        >
          Points
        </FilterLink>
        <FilterLink
          href={filtersHref(leagueKey, withView(filters, "trending"))}
          selected={filters.view === "trending"}
        >
          Trending
        </FilterLink>
      </FilterGroup>
      <FilterGroup label="Position">
        {positions.map((position) => (
          <FilterLink
            key={position ?? "all"}
            href={filtersHref(leagueKey, { ...filters, position })}
            selected={filters.position === position}
          >
            {position ?? "All"}
          </FilterLink>
        ))}
      </FilterGroup>
      <FilterGroup label="Sort by">
        {sorts.map(({ href, selected, label }) => (
          <FilterLink key={href} href={href} selected={selected}>
            {label}
          </FilterLink>
        ))}
      </FilterGroup>
    </div>
  );
}

function FilterGroup({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-1">
      <span className="mr-1 text-zinc-500">{label}</span>
      {children}
    </div>
  );
}

function FilterLink({
  href,
  selected,
  children,
}: {
  href: string;
  selected: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={selected ? "true" : undefined}
      className={`rounded-md px-2.5 py-1 ${
        selected
          ? "bg-foreground text-background"
          : "text-zinc-600 hover:bg-black/[.05] dark:text-zinc-400 dark:hover:bg-white/[.08]"
      }`}
    >
      {children}
    </Link>
  );
}

function Summary({ result }: { result: BestAvailableResponse }) {
  const asOf = new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/New_York",
  }).format(new Date(result.availableAsOf));
  const weeks =
    result.fromWeek === result.toWeek
      ? `week ${result.toWeek}`
      : `weeks ${result.fromWeek}–${result.toWeek}`;

  return (
    <p className="text-sm text-zinc-500">
      {result.season} {weeks}, scored with this league&apos;s rules ·{" "}
      {result.matchedPlayerCount} of {result.availablePlayerCount} available
      players have stats (QB, RB, WR, TE)
      {result.outPlayersExcluded && result.outPlayerCount > 0 && (
        <>
          {" "}
          · {result.outPlayerCount}{" "}
          {result.outPlayerCount === 1 ? "player" : "players"} Out or on IR not
          shown
        </>
      )}{" "}
      · waiver list from <time dateTime={result.availableAsOf}>{asOf}</time>
    </p>
  );
}

function TrendingSummary({ result }: { result: TrendingAvailableResponse }) {
  const asOf = new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/New_York",
  }).format(new Date(result.availableAsOf));
  return (
    <p className="text-sm text-zinc-500">
      {result.season} through week {result.latestWeek}, scored with this
      league&apos;s rules · each player&apos;s last game and last{" "}
      {result.recentGames} games played, with the change from their season
      average (weeks they didn&apos;t play are skipped) · unusual weeks are{" "}
      {result.unusualZScore}+ standard deviations from their season average · at
      least {result.minGames} games and a game since week{" "}
      {result.activeFromWeek}
      {result.outPlayersExcluded && result.outPlayerCount > 0 && (
        <>
          {" "}
          · {result.outPlayerCount}{" "}
          {result.outPlayerCount === 1 ? "player" : "players"} Out or on IR not
          shown
        </>
      )}{" "}
      · waiver list from <time dateTime={result.availableAsOf}>{asOf}</time>
    </p>
  );
}

const points = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function PlayersTable({
  leagueKey,
  result,
  sort,
}: {
  leagueKey: string;
  result: BestAvailableResponse;
  sort: BestAvailableSort;
}) {
  const sortedHeader = "font-semibold text-foreground";
  const recentWeeks =
    result.recentFromWeek === result.toWeek
      ? `Week ${result.toWeek}`
      : `Weeks ${result.recentFromWeek}–${result.toWeek}`;
  const groupStart = "border-l border-black/10 dark:border-white/15";
  return (
    <div className="overflow-x-auto rounded-lg border border-black/10 dark:border-white/15">
      <table className="w-full text-left text-sm">
        <thead className="bg-black/[.03] text-zinc-500 dark:bg-white/[.06]">
          <tr>
            <th colSpan={4} />
            <th
              colSpan={3}
              scope="colgroup"
              className={`px-3 pt-2 text-center font-medium ${groupStart}`}
            >
              Season
            </th>
            <th
              colSpan={3}
              scope="colgroup"
              className={`px-3 pt-2 text-center font-medium ${groupStart}`}
            >
              Last {RECENT_WEEKS} weeks{" "}
              <span className="font-normal whitespace-nowrap">
                ({recentWeeks})
              </span>
            </th>
          </tr>
          <tr>
            <th className="w-10 px-3 py-2 text-right font-medium">#</th>
            <th className="px-3 py-2 font-medium">Player</th>
            <th className="px-3 py-2 font-medium">Pos</th>
            <th className="px-3 py-2 font-medium">Team</th>
            <th className={`px-3 py-2 text-right font-medium ${groupStart}`}>
              Games
            </th>
            <th
              className={`px-3 py-2 text-right font-medium ${sort === "total" ? sortedHeader : ""}`}
              aria-sort={sort === "total" ? "descending" : undefined}
            >
              Points
            </th>
            <th
              className={`px-3 py-2 text-right font-medium ${sort === "per_game" ? sortedHeader : ""}`}
              aria-sort={sort === "per_game" ? "descending" : undefined}
            >
              Per game
            </th>
            <th className={`px-3 py-2 text-right font-medium ${groupStart}`}>
              Games
            </th>
            <th className="px-3 py-2 text-right font-medium">Points</th>
            <th className="px-3 py-2 text-right font-medium">Per game</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-black/5 dark:divide-white/10">
          {result.players.map((player, index) => (
            <tr key={player.yahooPlayerId}>
              <td className="px-3 py-2 text-right text-zinc-500 tabular-nums">
                {index + 1}
              </td>
              <td className="px-3 py-2">
                <PlayerCell
                  leagueKey={leagueKey}
                  gsisId={player.gsisId}
                  fullName={player.fullName}
                  headshotUrl={player.headshotUrl}
                />
              </td>
              <td className="px-3 py-2">{player.position}</td>
              <td className="px-3 py-2">{player.team ?? "—"}</td>
              <td className={`px-3 py-2 text-right tabular-nums ${groupStart}`}>
                {player.gamesPlayed}
              </td>
              <td className="px-3 py-2 text-right tabular-nums">
                {points.format(player.totalPoints)}
              </td>
              <td className="px-3 py-2 text-right tabular-nums">
                {points.format(player.pointsPerGame)}
              </td>
              <td className={`px-3 py-2 text-right tabular-nums ${groupStart}`}>
                {player.recentGamesPlayed}
              </td>
              <td className="px-3 py-2 text-right tabular-nums">
                {points.format(player.recentPoints)}
              </td>
              <td className="px-3 py-2 text-right tabular-nums">
                {player.recentPointsPerGame === null
                  ? "—"
                  : points.format(player.recentPointsPerGame)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
