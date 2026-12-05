import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ApiErrorNotice } from "@/components/api-error-notice";
import { LeagueHeader, LeagueHeaderFallback } from "@/components/league-header";
import { LeagueTabs, LeagueTabsFallback } from "@/components/league-tabs";
import {
  getPlayerSeason,
  JavaApiError,
  type PlayerSeasonResponse,
  type PlayerWeek,
} from "@/lib/java-api";
import { parseLeagueKey } from "@/lib/league-key";
import { leagueKeyFrom } from "@/lib/league-route";
import {
  formatWeeks,
  gameStatusLabel,
  isGsisId,
  outInjuries,
  parseSource,
  type PlayerSource,
  practiceLabel,
} from "@/lib/player-season";

export const metadata: Metadata = { title: "Player" };

type Props = PageProps<"/leagues/[leagueKey]/players/[gsisId]">;

const SOURCE_LABELS: Record<PlayerSource, string> = {
  "best-available": "Best available",
  injuries: "Injuries",
};

// `params` and `searchParams` are request-time data, so they are only read inside
// <Suspense>; the page shell is prerendered.
export default function PlayerPage(props: Props) {
  return (
    <div className="space-y-8">
      <div className="space-y-6">
        <Suspense fallback={<LeagueHeaderFallback />}>
          <LeagueHeader params={props.params} />
        </Suspense>
        <Suspense fallback={<LeagueTabsFallback />}>
          <SourceTabs params={props.params} searchParams={props.searchParams} />
        </Suspense>
      </div>

      <Suspense fallback={<p className="text-zinc-500">Loading player…</p>}>
        <PlayerSeason params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

/** The league tabs, with the tab the player was opened from highlighted. */
async function SourceTabs({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const from = parseSource(await searchParams);
  return <LeagueTabs params={params} active={from} />;
}

async function PlayerSeason({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const leagueKey = await leagueKeyFrom(params);
  const gsisId = decodeURIComponent((await params).gsisId);
  if (!isGsisId(gsisId)) notFound();
  const from = parseSource(await searchParams);
  await connection();

  const backLink = from && (
    <Link
      href={`/leagues/${leagueKey}/${from}`}
      className="text-sm text-zinc-500 hover:text-foreground"
    >
      ← Back to {SOURCE_LABELS[from]}
    </Link>
  );

  const { gameId, leagueId } = parseLeagueKey(leagueKey);
  let result: PlayerSeasonResponse;
  try {
    result = await getPlayerSeason(gameId, leagueId, gsisId);
  } catch (error) {
    if (error instanceof JavaApiError && error.status === 404) {
      return (
        <div className="space-y-4">
          {backLink}
          <p className="text-zinc-500">
            {error.detail ?? "This player's stats aren't loaded for this league's season."}
          </p>
        </div>
      );
    }
    return <ApiErrorNotice what="the player's season" error={error} />;
  }

  return (
    <div className="space-y-6">
      {backLink}
      <PlayerHeading player={result} />
      {!result.onRoster && (
        <p className="text-sm text-zinc-500">
          Not on a current nflverse roster (released, or a kicker), so game stats aren&apos;t
          loaded. Only the injury report history is shown.
        </p>
      )}
      <OutNote player={result} />
      <SeasonTotals player={result} />
      {result.weeks.length === 0 ? (
        <p className="text-zinc-500">No {result.season} weeks are loaded yet.</p>
      ) : (
        <WeeksTable player={result} />
      )}
    </div>
  );
}

function PlayerHeading({ player }: { player: PlayerSeasonResponse }) {
  return (
    <div className="flex items-center gap-4">
      {player.headshotUrl ? (
        <Image
          src={player.headshotUrl}
          alt=""
          width={64}
          height={64}
          className="size-16 rounded-full bg-black/5 object-cover dark:bg-white/10"
        />
      ) : (
        <span className="size-16 rounded-full bg-black/5 dark:bg-white/10" />
      )}
      <div>
        <h2 className="text-xl font-semibold tracking-tight">{player.fullName}</h2>
        <p className="text-sm text-zinc-500">
          {player.position} · {player.team ?? "No team"} · {player.season} regular season
          {player.onReserve && (
            <>
              {" "}
              <Badge tone="red">On IR / reserve</Badge>
            </>
          )}
        </p>
      </div>
    </div>
  );
}

/** Whether the player was ever Out, and how many games the team played without the player. */
function OutNote({ player }: { player: PlayerSeasonResponse }) {
  const wasOut = player.outWeeks.length > 0;
  if (!wasOut && player.gamesMissed === 0 && !player.onReserve) {
    return (
      <p className="text-sm text-zinc-500">
        Never listed Out on an injury report this season.
      </p>
    );
  }
  const injuries = outInjuries(player.weeks);
  return (
    <div
      role="note"
      className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100"
    >
      <ul className="list-disc space-y-1 pl-5">
        {wasOut ? (
          <li>
            <span className="font-medium">Out</span> on the final injury report in{" "}
            {formatWeeks(player.outWeeks)}
            {injuries.length > 0 && <> ({injuries.join(", ")})</>}.
          </li>
        ) : (
          <li>Never listed Out on an injury report this season.</li>
        )}
        {player.gamesMissed > 0 && (
          <li>
            Missed {player.gamesMissed} {player.gamesMissed === 1 ? "game" : "games"} the team
            played.
          </li>
        )}
        {player.onReserve && <li>Currently on IR or another reserve list.</li>}
      </ul>
    </div>
  );
}

const points = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function SeasonTotals({ player }: { player: PlayerSeasonResponse }) {
  const stats: { label: string; value: string }[] = [
    { label: "Games played", value: String(player.gamesPlayed) },
    { label: "Games missed", value: String(player.gamesMissed) },
    { label: "Weeks Out", value: String(player.outWeeks.length) },
  ];
  if (player.scoringLoaded) {
    stats.push(
      { label: "Points", value: player.totalPoints === null ? "—" : points.format(player.totalPoints) },
      {
        label: "Per game",
        value: player.pointsPerGame === null ? "—" : points.format(player.pointsPerGame),
      },
    );
  }
  return (
    <div className="space-y-2">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {stats.map(({ label, value }) => (
          <div
            key={label}
            className="rounded-lg border border-black/10 px-3 py-2 dark:border-white/15"
          >
            <dt className="text-xs text-zinc-500">{label}</dt>
            <dd className="text-lg font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {!player.scoringLoaded && (
        <p className="text-sm text-zinc-500">
          This league&apos;s scoring rules aren&apos;t loaded, so fantasy points aren&apos;t shown.
        </p>
      )}
    </div>
  );
}

/** Box-score columns, chosen by position so the busiest stats come first. */
interface StatColumn {
  label: string;
  title: string;
  value: (week: PlayerWeek) => number | string | null;
  total?: (weeks: PlayerWeek[]) => number | string;
}

const sum = (pick: (week: PlayerWeek) => number | null) => (weeks: PlayerWeek[]) =>
  weeks.reduce((total, week) => total + (pick(week) ?? 0), 0);

const pair = (a: number | null, b: number | null) => (a === null && b === null ? null : `${a ?? 0}/${b ?? 0}`);

const PASSING: StatColumn[] = [
  {
    label: "Cmp/Att",
    title: "Completions / attempts",
    value: (w) => pair(w.completions, w.attempts),
    total: (ws) => `${sum((w) => w.completions)(ws)}/${sum((w) => w.attempts)(ws)}`,
  },
  { label: "Pass Yds", title: "Passing yards", value: (w) => w.passingYards, total: sum((w) => w.passingYards) },
  { label: "Pass TD", title: "Passing touchdowns", value: (w) => w.passingTds, total: sum((w) => w.passingTds) },
  { label: "Int", title: "Interceptions", value: (w) => w.interceptions, total: sum((w) => w.interceptions) },
];
const RUSHING: StatColumn[] = [
  { label: "Car", title: "Carries", value: (w) => w.carries, total: sum((w) => w.carries) },
  { label: "Rush Yds", title: "Rushing yards", value: (w) => w.rushingYards, total: sum((w) => w.rushingYards) },
  { label: "Rush TD", title: "Rushing touchdowns", value: (w) => w.rushingTds, total: sum((w) => w.rushingTds) },
];
const RECEIVING: StatColumn[] = [
  {
    label: "Rec/Tgt",
    title: "Receptions / targets",
    value: (w) => pair(w.receptions, w.targets),
    total: (ws) => `${sum((w) => w.receptions)(ws)}/${sum((w) => w.targets)(ws)}`,
  },
  { label: "Rec Yds", title: "Receiving yards", value: (w) => w.receivingYards, total: sum((w) => w.receivingYards) },
  { label: "Rec TD", title: "Receiving touchdowns", value: (w) => w.receivingTds, total: sum((w) => w.receivingTds) },
];
const FUMBLES: StatColumn = {
  label: "FL",
  title: "Fumbles lost",
  value: (w) => w.fumblesLost,
  total: sum((w) => w.fumblesLost),
};

function statColumns(position: string): StatColumn[] {
  if (position === "QB") return [...PASSING, ...RUSHING, FUMBLES];
  if (position === "RB") return [...RUSHING, ...RECEIVING, FUMBLES];
  return [...RECEIVING, ...RUSHING, FUMBLES];
}

function WeeksTable({ player }: { player: PlayerSeasonResponse }) {
  const columns = statColumns(player.position);
  const played = player.weeks.filter((week) => week.gameStatus === "PLAYED");
  const groupStart = "border-l border-black/10 dark:border-white/15";
  return (
    <div className="overflow-x-auto rounded-lg border border-black/10 dark:border-white/15">
      <table className="w-full text-left text-sm">
        <thead className="bg-black/[.03] text-zinc-500 dark:bg-white/[.06]">
          <tr>
            <th className="px-3 py-2 text-right font-medium">Wk</th>
            <th className="px-3 py-2 font-medium">Opp</th>
            <th className="px-3 py-2 font-medium">Game</th>
            <th className="px-3 py-2 font-medium">Injury report</th>
            {player.scoringLoaded && (
              <th className={`px-3 py-2 text-right font-medium ${groupStart}`}>Points</th>
            )}
            {columns.map((column, index) => (
              <th
                key={column.label}
                title={column.title}
                className={`px-3 py-2 text-right font-medium whitespace-nowrap ${
                  index === 0 && !player.scoringLoaded ? groupStart : ""
                }`}
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-black/5 dark:divide-white/10">
          {player.weeks.map((week) => (
            <tr
              key={week.week}
              className={week.out ? "bg-red-50 dark:bg-red-950/40" : undefined}
            >
              <td className="px-3 py-2 text-right text-zinc-500 tabular-nums">{week.week}</td>
              <td className="px-3 py-2 whitespace-nowrap">
                {/* nflverse doesn't say home or away, so no "vs" / "@". */}
                {week.opponent ?? "—"}
              </td>
              <td className="px-3 py-2 whitespace-nowrap">
                <GameCell week={week} />
              </td>
              <td className="px-3 py-2">
                <InjuryCell week={week} />
              </td>
              {player.scoringLoaded && (
                <td className={`px-3 py-2 text-right font-medium tabular-nums ${groupStart}`}>
                  {week.points === null ? "—" : points.format(week.points)}
                </td>
              )}
              {columns.map((column, index) => (
                <td
                  key={column.label}
                  className={`px-3 py-2 text-right tabular-nums ${
                    index === 0 && !player.scoringLoaded ? groupStart : ""
                  }`}
                >
                  {week.gameStatus === "PLAYED" ? (column.value(week) ?? 0) : "—"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {played.length > 0 && (
          <tfoot className="border-t border-black/10 font-medium dark:border-white/15">
            <tr>
              <td colSpan={4} className="px-3 py-2">
                Season ({played.length} {played.length === 1 ? "game" : "games"})
              </td>
              {player.scoringLoaded && (
                <td className={`px-3 py-2 text-right tabular-nums ${groupStart}`}>
                  {player.totalPoints === null ? "—" : points.format(player.totalPoints)}
                </td>
              )}
              {columns.map((column, index) => (
                <td
                  key={column.label}
                  className={`px-3 py-2 text-right tabular-nums ${
                    index === 0 && !player.scoringLoaded ? groupStart : ""
                  }`}
                >
                  {column.total ? column.total(played) : ""}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}

function GameCell({ week }: { week: PlayerWeek }) {
  const label = gameStatusLabel(week.gameStatus);
  if (week.gameStatus === "DID_NOT_PLAY") {
    return <span className="font-medium text-red-700 dark:text-red-300">{label}</span>;
  }
  if (week.gameStatus === "PLAYED") return <span>{label}</span>;
  return <span className="text-zinc-500">{label}</span>;
}

function InjuryCell({ week }: { week: PlayerWeek }) {
  if (!week.onInjuryReport) return <span className="text-zinc-400">—</span>;
  const practice = practiceLabel(week.practiceStatus);
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
      {week.reportStatus ? (
        <Badge tone={week.out ? "red" : "amber"}>{week.reportStatus}</Badge>
      ) : (
        <span className="text-zinc-500">No game status</span>
      )}
      {week.injury && <span>{week.injury}</span>}
      {practice && <span className="text-xs text-zinc-500">{practice}</span>}
    </span>
  );
}

function Badge({ tone, children }: { tone: "red" | "amber"; children: React.ReactNode }) {
  const colors =
    tone === "red"
      ? "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200"
      : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200";
  return (
    <span className={`rounded px-1.5 py-0.5 text-xs font-medium whitespace-nowrap ${colors}`}>
      {children}
    </span>
  );
}
