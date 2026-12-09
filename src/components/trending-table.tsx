import { PlayerCell } from "@/components/player-cell";
import type {
  TrendingAvailableResponse,
  TrendingPlayer,
  TrendingSort,
  UnusualWeek,
} from "@/lib/java-api";
import { formatStandardDeviations, usageFor } from "@/lib/trending";

const points = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const pointsDelta = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: "exceptZero",
});
const usage = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const usageDelta = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
  signDisplay: "exceptZero",
});

const groupStart = "border-l border-black/10 dark:border-white/15";
const sortedHeader = "font-semibold text-foreground";

/**
 * The trending view: each player's last game and last 3 games played against their season
 * per-game average, for league points and for usage (carries for RBs, targets for WRs and TEs).
 */
export function TrendingTable({
  leagueKey,
  result,
  sort,
}: {
  leagueKey: string;
  result: TrendingAvailableResponse;
  sort: TrendingSort;
}) {
  const header = (column: TrendingSort | null, label: string, extra = "") => (
    <th
      className={`px-3 py-2 text-right font-medium whitespace-nowrap ${extra} ${column === sort ? sortedHeader : ""}`}
      aria-sort={column === sort ? "descending" : undefined}
    >
      {label}
    </th>
  );
  return (
    <div className="overflow-x-auto rounded-lg border border-black/10 dark:border-white/15">
      <table className="w-full text-left text-sm">
        <thead className="bg-black/[.03] text-zinc-500 dark:bg-white/[.06]">
          <tr>
            <th colSpan={5} />
            <th
              colSpan={5}
              scope="colgroup"
              className={`px-3 pt-2 text-center font-medium ${groupStart}`}
            >
              Points per game
            </th>
            <th
              colSpan={4}
              scope="colgroup"
              className={`px-3 pt-2 text-center font-medium ${groupStart}`}
            >
              Usage per game{" "}
              <span className="font-normal whitespace-nowrap">
                (RB carries, WR/TE targets)
              </span>
            </th>
          </tr>
          <tr>
            <th className="w-10 px-3 py-2 text-right font-medium">#</th>
            <th className="px-3 py-2 font-medium">Player</th>
            <th className="px-3 py-2 font-medium">Pos</th>
            <th className="px-3 py-2 font-medium">Team</th>
            <th className="px-3 py-2 text-right font-medium">Games</th>
            {header(null, "Season", groupStart)}
            <th
              className="px-3 py-2 text-right font-medium whitespace-nowrap"
              title="Standard deviation of points per game played"
            >
              Std dev
            </th>
            {header("points_1", "Last game")}
            {header("points_3", `Last ${result.recentGames}`)}
            <th
              className="px-3 py-2 font-medium whitespace-nowrap"
              title={`Games ${result.unusualZScore} or more standard deviations from the season average`}
            >
              Unusual weeks
            </th>
            <th className={`px-3 py-2 font-medium ${groupStart}`}>Stat</th>
            {header(null, "Season")}
            {header("usage_1", "Last game")}
            {header("usage_3", `Last ${result.recentGames}`)}
          </tr>
        </thead>
        <tbody className="divide-y divide-black/5 dark:divide-white/10">
          {result.players.map((player, index) => (
            <TrendingRow
              key={player.yahooPlayerId}
              leagueKey={leagueKey}
              player={player}
              rank={index + 1}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TrendingRow({
  leagueKey,
  player,
  rank,
}: {
  leagueKey: string;
  player: TrendingPlayer;
  rank: number;
}) {
  const usageStats = usageFor(player);
  const lastWeek = `wk ${player.lastGameWeek}`;
  const recentWeeks =
    player.recentFromWeek === player.lastGameWeek
      ? lastWeek
      : `wks ${player.recentFromWeek}–${player.lastGameWeek}`;
  const cell = "px-3 py-2 text-right tabular-nums";
  return (
    <tr>
      <td className="px-3 py-2 text-right text-zinc-500 tabular-nums">
        {rank}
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
      <td className={cell}>{player.gamesPlayed}</td>
      <td className={`${cell} ${groupStart}`}>
        {points.format(player.seasonPointsPerGame)}
      </td>
      <td className={`${cell} text-zinc-500`}>
        {player.seasonPointsStdDev === null
          ? "—"
          : points.format(player.seasonPointsStdDev)}
      </td>
      <td className={cell}>
        <TrendValue
          value={points.format(player.lastGamePoints)}
          trend={player.pointsTrend1}
          format={pointsDelta}
          weeks={lastWeek}
        />
      </td>
      <td className={cell}>
        <TrendValue
          value={points.format(player.recentPointsPerGame)}
          trend={player.pointsTrend3}
          format={pointsDelta}
          weeks={recentWeeks}
        />
      </td>
      <td className="px-3 py-2">
        <UnusualWeeks weeks={player.unusualWeeks} />
      </td>
      {usageStats ? (
        <>
          <td className={`px-3 py-2 ${groupStart}`}>{usageStats.label}</td>
          <td className={cell}>{usage.format(usageStats.season)}</td>
          <td className={cell}>
            <TrendValue
              value={String(usageStats.lastGame)}
              trend={usageStats.trend1}
              format={usageDelta}
              weeks={lastWeek}
            />
          </td>
          <td className={cell}>
            <TrendValue
              value={usage.format(usageStats.recent)}
              trend={usageStats.trend3}
              format={usageDelta}
              weeks={recentWeeks}
            />
          </td>
        </>
      ) : (
        <>
          <td className={`px-3 py-2 text-zinc-400 ${groupStart}`}>—</td>
          <td className={`${cell} text-zinc-400`}>—</td>
          <td className={`${cell} text-zinc-400`}>—</td>
          <td className={`${cell} text-zinc-400`}>—</td>
        </>
      )}
    </tr>
  );
}

/** Each unusual game: week, points, and standard deviations from the season average. */
function UnusualWeeks({ weeks }: { weeks: UnusualWeek[] }) {
  if (weeks.length === 0) {
    return <span className="text-zinc-400">—</span>;
  }
  return (
    <ul className="flex flex-col gap-0.5 text-xs whitespace-nowrap">
      {weeks.map((week) => (
        <li key={week.week} className="tabular-nums">
          wk {week.week}: {points.format(week.points)}{" "}
          <span
            className={
              week.standardDeviations > 0
                ? "text-emerald-700 dark:text-emerald-400"
                : "text-rose-700 dark:text-rose-400"
            }
          >
            {formatStandardDeviations(week.standardDeviations)}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** A value with its change from the season average and the weeks it covers underneath. */
function TrendValue({
  value,
  trend,
  format,
  weeks,
}: {
  value: string;
  trend: number;
  format: Intl.NumberFormat;
  weeks: string;
}) {
  const color =
    trend > 0
      ? "text-emerald-700 dark:text-emerald-400"
      : trend < 0
        ? "text-rose-700 dark:text-rose-400"
        : "text-zinc-500";
  return (
    <span className="inline-flex flex-col items-end leading-tight">
      <span>{value}</span>
      <span className="text-xs whitespace-nowrap">
        <span className={color}>{format.format(trend)}</span>{" "}
        <span className="text-zinc-500">{weeks}</span>
      </span>
    </span>
  );
}
