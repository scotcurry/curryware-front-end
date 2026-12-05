import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ApiErrorNotice } from "@/components/api-error-notice";
import { LeagueHeader, LeagueHeaderFallback } from "@/components/league-header";
import { LeagueTabs, LeagueTabsFallback } from "@/components/league-tabs";
import { injuriesHref, parseDirection, statusLabel } from "@/lib/injury-filters";
import {
  getOutStatusChanges,
  JavaApiError,
  type OutDirection,
  type OutStatusChange,
  type OutStatusChangesResponse,
} from "@/lib/java-api";
import { parseLeagueKey } from "@/lib/league-key";
import { leagueKeyFrom } from "@/lib/league-route";
import { playerHref } from "@/lib/player-season";

export const metadata: Metadata = { title: "Injuries" };

type Props = PageProps<"/leagues/[leagueKey]/injuries">;

// `params` and `searchParams` are request-time data, so they are only read inside
// <Suspense>; the page shell is prerendered.
export default function InjuriesPage(props: Props) {
  return (
    <div className="space-y-8">
      <div className="space-y-6">
        <Suspense fallback={<LeagueHeaderFallback />}>
          <LeagueHeader params={props.params} />
        </Suspense>
        <Suspense fallback={<LeagueTabsFallback active="injuries" />}>
          <LeagueTabs params={props.params} active="injuries" />
        </Suspense>
      </div>

      <Suspense fallback={<p className="text-zinc-500">Loading injury report changes…</p>}>
        <OutChanges params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function OutChanges({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const leagueKey = await leagueKeyFrom(params);
  const direction = parseDirection(await searchParams);
  await connection();

  const { gameId, leagueId } = parseLeagueKey(leagueKey);
  let result: OutStatusChangesResponse;
  try {
    result = await getOutStatusChanges(gameId, leagueId);
  } catch (error) {
    if (error instanceof JavaApiError && error.status === 404) {
      return (
        <p className="text-zinc-500">
          {error.detail ?? "Injury reports aren't loaded for this league's season."}
        </p>
      );
    }
    return <ApiErrorNotice what="injury report changes" error={error} />;
  }

  const changes = direction
    ? result.changes.filter((change) => change.direction === direction)
    : result.changes;
  const weeks = [...new Set(changes.map((change) => change.week))];

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Filters leagueKey={leagueKey} direction={direction} result={result} />
        <Summary result={result} />
      </div>
      {weeks.length === 0 ? (
        <p className="text-zinc-500">No players moved {directionText(direction)} in these weeks.</p>
      ) : (
        weeks.map((week) => (
          <section key={week} className="space-y-2">
            <h2 className="text-base font-semibold">Week {week}</h2>
            <ChangesTable
              leagueKey={leagueKey}
              changes={changes.filter((change) => change.week === week)}
            />
          </section>
        ))
      )}
    </div>
  );
}

function directionText(direction: OutDirection | undefined): string {
  if (direction === "ON") return "onto Out";
  if (direction === "OFF") return "off Out";
  return "onto or off Out";
}

function Filters({
  leagueKey,
  direction,
  result,
}: {
  leagueKey: string;
  direction: OutDirection | undefined;
  result: OutStatusChangesResponse;
}) {
  const count = (d: OutDirection) => result.changes.filter((c) => c.direction === d).length;
  const options: { value: OutDirection | undefined; label: string }[] = [
    { value: undefined, label: `All (${result.changes.length})` },
    { value: "ON", label: `Ruled Out (${count("ON")})` },
    { value: "OFF", label: `Off Out (${count("OFF")})` },
  ];
  return (
    <div role="group" aria-label="Direction" className="flex flex-wrap items-center gap-1 text-sm">
      <span className="mr-1 text-zinc-500">Show</span>
      {options.map(({ value, label }) => {
        const selected = value === direction;
        return (
          <Link
            key={value ?? "all"}
            href={injuriesHref(leagueKey, value)}
            aria-current={selected ? "true" : undefined}
            className={`rounded-md px-2.5 py-1 ${
              selected
                ? "bg-foreground text-background"
                : "text-zinc-600 hover:bg-black/[.05] dark:text-zinc-400 dark:hover:bg-white/[.08]"
            }`}
          >
            {label}
          </Link>
        );
      })}
    </div>
  );
}

const timeFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/New_York",
});

function Summary({ result }: { result: OutStatusChangesResponse }) {
  const weeks =
    result.fromWeek === result.toWeek
      ? `week ${result.toWeek}`
      : `weeks ${result.fromWeek}–${result.toWeek}`;
  return (
    <p className="text-sm text-zinc-500">
      {result.season} {weeks} · each team&apos;s final injury report compared with its previous
      one (a week counts once the team&apos;s final report is out) ·{" "}
      {result.availableAsOf ? (
        <>
          waiver list from{" "}
          <time dateTime={result.availableAsOf}>
            {timeFormat.format(new Date(result.availableAsOf))}
          </time>
        </>
      ) : (
        "no waiver list loaded for this league"
      )}
    </p>
  );
}

function ChangesTable({
  leagueKey,
  changes,
}: {
  leagueKey: string;
  changes: OutStatusChange[];
}) {
  return (
    <div className="overflow-x-auto rounded-lg border border-black/10 dark:border-white/15">
      <table className="w-full text-left text-sm">
        <thead className="bg-black/[.03] text-zinc-500 dark:bg-white/[.06]">
          <tr>
            <th className="px-3 py-2 font-medium">Player</th>
            <th className="px-3 py-2 font-medium">Pos</th>
            <th className="px-3 py-2 font-medium">Team</th>
            <th className="px-3 py-2 font-medium">Change</th>
            <th className="px-3 py-2 font-medium">Injury</th>
            <th className="px-3 py-2 font-medium">League</th>
            <th className="px-3 py-2 font-medium">Detected</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-black/5 dark:divide-white/10">
          {changes.map((change) => (
            <tr key={`${change.direction}-${change.gsisId}`}>
              <td className="px-3 py-2">
                <span className="flex items-center gap-2">
                  {change.headshotUrl ? (
                    <Image
                      src={change.headshotUrl}
                      alt=""
                      width={28}
                      height={28}
                      className="size-7 rounded-full bg-black/5 object-cover dark:bg-white/10"
                    />
                  ) : (
                    <span className="size-7 rounded-full bg-black/5 dark:bg-white/10" />
                  )}
                  {/* Every player here is on the injury report, so the season page always exists
                      (players off the rosters, e.g. released or kickers, show injury history only). */}
                  <Link
                    href={playerHref(leagueKey, change.gsisId, "injuries")}
                    className="font-medium hover:underline"
                  >
                    {change.fullName}
                  </Link>
                </span>
              </td>
              <td className="px-3 py-2">{change.position}</td>
              <td className="px-3 py-2">{change.team ?? "—"}</td>
              <td className="px-3 py-2 whitespace-nowrap">
                <DirectionBadge direction={change.direction} />{" "}
                <span className="text-zinc-500">
                  {statusLabel(change.previousStatus, change.onPreviousReport)}
                  {change.previousWeek ? ` (wk ${change.previousWeek})` : ""} →
                </span>{" "}
                {statusLabel(change.currentStatus, change.onCurrentReport)}
              </td>
              <td className="px-3 py-2">{change.injury ?? "—"}</td>
              <td className="px-3 py-2">
                <Availability available={change.availableInLeague} />
              </td>
              <td className="px-3 py-2 whitespace-nowrap text-zinc-500">
                {change.detectedAt ? (
                  <time dateTime={change.detectedAt}>
                    {timeFormat.format(new Date(change.detectedAt))}
                  </time>
                ) : (
                  "—"
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DirectionBadge({ direction }: { direction: OutDirection }) {
  return direction === "ON" ? (
    <span className="rounded bg-red-100 px-1.5 py-0.5 text-xs font-medium text-red-800 dark:bg-red-950 dark:text-red-200">
      Out
    </span>
  ) : (
    <span className="rounded bg-green-100 px-1.5 py-0.5 text-xs font-medium text-green-800 dark:bg-green-950 dark:text-green-200">
      Off Out
    </span>
  );
}

function Availability({ available }: { available: boolean | null }) {
  if (available === null) return <span className="text-zinc-500">—</span>;
  return available ? (
    <span className="font-medium">Available</span>
  ) : (
    <span className="text-zinc-500">Rostered</span>
  );
}
