import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ApiErrorNotice } from "@/components/api-error-notice";
import { LeagueHeader, LeagueHeaderFallback } from "@/components/league-header";
import { LeagueTabs, LeagueTabsFallback } from "@/components/league-tabs";
import {
  draftHref,
  ordinal,
  parseTeam,
  pickLabel,
  positionChange,
  selectedTeamKey,
  signed,
  surplusClass,
} from "@/lib/draft-analysis";
import {
  getDraftAnalysis,
  JavaApiError,
  type DraftAnalysisResponse,
  type DraftPickValue,
  type TeamDraftValue,
} from "@/lib/java-api";
import { parseLeagueKey } from "@/lib/league-key";
import { leagueKeyFrom } from "@/lib/league-route";

export const metadata: Metadata = { title: "Draft" };

type Props = PageProps<"/leagues/[leagueKey]/draft">;

// `params` and `searchParams` are request-time data, so they are only read inside
// <Suspense>; the page shell is prerendered.
export default function DraftPage(props: Props) {
  return (
    <div className="space-y-8">
      <div className="space-y-6">
        <Suspense fallback={<LeagueHeaderFallback />}>
          <LeagueHeader params={props.params} />
        </Suspense>
        <Suspense fallback={<LeagueTabsFallback active="draft" />}>
          <LeagueTabs params={props.params} active="draft" />
        </Suspense>
      </div>

      <Suspense fallback={<p className="text-zinc-500">Loading the draft analysis…</p>}>
        <DraftAnalysis params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function DraftAnalysis({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const leagueKey = await leagueKeyFrom(params);
  const requestedTeam = parseTeam(await searchParams);
  await connection();

  const { gameId, leagueId } = parseLeagueKey(leagueKey);
  let result: DraftAnalysisResponse;
  try {
    result = await getDraftAnalysis(gameId, leagueId);
  } catch (error) {
    if (error instanceof JavaApiError && error.status === 404) {
      return (
        <p className="text-zinc-500">
          {error.detail ?? "This league's draft and weekly points aren't loaded."}
        </p>
      );
    }
    return <ApiErrorNotice what="the draft analysis" error={error} />;
  }

  const teamKey = selectedTeamKey(result, requestedTeam);
  const team = result.teams.find((t) => t.teamKey === teamKey);
  const myTeam = result.teams.find((t) => t.myTeam);
  const teamPicks = result.picks.filter((pick) => pick.teamKey === teamKey);

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <Summary result={result} />
        {myTeam && <MyTeamSummary team={myTeam} teamCount={result.teams.length} />}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-2">
          <h2 className="text-base font-semibold">Best 3 picks in the league</h2>
          <TopPicks picks={result.bestPicks} pickCount={result.picks.length} />
        </section>
        <section className="space-y-2">
          <h2 className="text-base font-semibold">Worst 3 picks in the league</h2>
          <TopPicks picks={result.worstPicks} pickCount={result.picks.length} />
        </section>
      </div>

      <section className="space-y-2">
        <h2 className="text-base font-semibold">Teams by draft surplus</h2>
        <TeamsTable leagueKey={leagueKey} teams={result.teams} selected={teamKey} />
      </section>

      {team && (
        <section className="space-y-2">
          <h2 className="text-base font-semibold">
            {team.teamName ?? team.teamKey}
            {team.myTeam ? " (your team)" : ""}: every pick
          </h2>
          <PicksTable picks={teamPicks} pickCount={result.picks.length} />
        </section>
      )}

      <Method result={result} />
    </div>
  );
}

const timeFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/New_York",
});

function Summary({ result }: { result: DraftAnalysisResponse }) {
  return (
    <p className="text-sm text-zinc-500">
      {result.season ? `${result.season} · ` : ""}
      {result.teamCount}-team {result.draftType} draft, {result.picks.length} picks · points
      through week {result.throughWeek}
      {result.pointsLoadedAt && (
        <>
          {" "}
          · updated{" "}
          <time dateTime={result.pointsLoadedAt}>
            {timeFormat.format(new Date(result.pointsLoadedAt))}
          </time>
        </>
      )}
    </p>
  );
}

function MyTeamSummary({ team, teamCount }: { team: TeamDraftValue; teamCount: number }) {
  return (
    <p className="text-sm">
      Your team, <span className="font-medium">{team.teamName}</span>, drafted{" "}
      <span className="font-medium">
        {ordinal(team.rank)} best of {teamCount}
      </span>
      : <span className={surplusClass(team.totalSurplus)}>{signed(team.totalSurplus)}</span>{" "}
      points of value over what its draft slots returned on average. Best pick{" "}
      <span className="font-medium">{team.bestPick.playerName}</span> (
      {signed(team.bestPick.surplus)}), worst{" "}
      <span className="font-medium">{team.worstPick.playerName}</span> (
      {signed(team.worstPick.surplus)}).
    </p>
  );
}

function PlayerName({ pick }: { pick: DraftPickValue }) {
  return (
    <span className="flex items-center gap-2">
      {pick.headshotUrl ? (
        <Image
          src={pick.headshotUrl}
          alt=""
          width={28}
          height={28}
          className="size-7 rounded-full bg-black/5 object-cover dark:bg-white/10"
        />
      ) : (
        <span className="size-7 rounded-full bg-black/5 dark:bg-white/10" />
      )}
      <span>
        <span className="font-medium">{pick.playerName ?? `Player ${pick.playerId}`}</span>
        <span className="block text-xs text-zinc-500">
          {pick.position ?? "?"}
          {pick.nflTeam ? ` · ${pick.nflTeam}` : ""}
        </span>
      </span>
    </span>
  );
}

function TeamName({ name, mine }: { name: string | null; mine: boolean }) {
  return (
    <span className={mine ? "font-medium" : undefined}>
      {name ?? "—"}
      {mine && (
        <span className="ml-1.5 rounded bg-blue-100 px-1.5 py-0.5 text-xs font-medium text-blue-800 dark:bg-blue-950 dark:text-blue-200">
          You
        </span>
      )}
    </span>
  );
}

const tableClass = "overflow-x-auto rounded-lg border border-black/10 dark:border-white/15";
const headClass = "bg-black/[.03] text-zinc-500 dark:bg-white/[.06]";
const bodyClass = "divide-y divide-black/5 dark:divide-white/10";
const cell = "px-3 py-2";
const numberCell = "px-3 py-2 text-right tabular-nums";

function TopPicks({ picks, pickCount }: { picks: DraftPickValue[]; pickCount: number }) {
  return (
    <div className={tableClass}>
      <table className="w-full text-left text-sm">
        <thead className={headClass}>
          <tr>
            <th className={`${cell} font-medium`}>Player</th>
            <th className={`${cell} font-medium`}>Pick</th>
            <th className={`${cell} font-medium`}>Drafted → finished</th>
            <th className={`${numberCell} font-medium`}>Surplus</th>
            <th className={`${cell} font-medium`}>Team</th>
          </tr>
        </thead>
        <tbody className={bodyClass}>
          {picks.map((pick) => (
            <tr key={pick.pick} className={pick.myTeam ? "bg-blue-50/60 dark:bg-blue-950/30" : undefined}>
              <td className={cell}>
                <PlayerName pick={pick} />
              </td>
              <td className={`${cell} whitespace-nowrap`}>{pickLabel(pick)}</td>
              <td className={`${cell} whitespace-nowrap`}>{positionChange(pick)}</td>
              <td className={`${numberCell} font-medium ${surplusClass(pick.surplus)}`}>
                {signed(pick.surplus)}
                <span className="block text-xs font-normal text-zinc-500">
                  {ordinal(pick.valueRank)} of {pickCount}
                </span>
              </td>
              <td className={cell}>
                <TeamName name={pick.teamName} mine={pick.myTeam} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TeamsTable({
  leagueKey,
  teams,
  selected,
}: {
  leagueKey: string;
  teams: TeamDraftValue[];
  selected: string | undefined;
}) {
  return (
    <div className={tableClass}>
      <table className="w-full text-left text-sm">
        <thead className={headClass}>
          <tr>
            <th className={`${numberCell} font-medium`}>#</th>
            <th className={`${cell} font-medium`}>Team</th>
            <th className={`${numberCell} font-medium`}>Surplus</th>
            <th className={`${numberCell} font-medium`}>Value</th>
            <th className={`${numberCell} font-medium`}>Expected</th>
            <th className={`${numberCell} font-medium`}>Points</th>
            <th className={`${cell} font-medium`}>Best pick</th>
            <th className={`${cell} font-medium`}>Worst pick</th>
          </tr>
        </thead>
        <tbody className={bodyClass}>
          {teams.map((team) => (
            <tr
              key={team.teamKey}
              className={team.myTeam ? "bg-blue-50/60 dark:bg-blue-950/30" : undefined}
            >
              <td className={numberCell}>{team.rank}</td>
              <td className={cell}>
                <Link
                  href={draftHref(leagueKey, team.teamKey)}
                  aria-current={team.teamKey === selected ? "true" : undefined}
                  className="hover:underline aria-[current]:underline"
                >
                  <TeamName name={team.teamName} mine={team.myTeam} />
                </Link>
                {team.managerNames && (
                  <span className="block text-xs text-zinc-500">{team.managerNames}</span>
                )}
              </td>
              <td className={`${numberCell} font-medium ${surplusClass(team.totalSurplus)}`}>
                {signed(team.totalSurplus)}
              </td>
              <td className={numberCell}>{team.totalValue.toFixed(1)}</td>
              <td className={`${numberCell} text-zinc-500`}>{team.totalExpectedValue.toFixed(1)}</td>
              <td className={numberCell}>{team.totalPoints.toFixed(1)}</td>
              <td className={cell}>
                <PickSummary pick={team.bestPick} />
              </td>
              <td className={cell}>
                <PickSummary pick={team.worstPick} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PickSummary({ pick }: { pick: DraftPickValue }) {
  return (
    <span className="whitespace-nowrap">
      {pick.playerName ?? `Player ${pick.playerId}`}{" "}
      <span className={surplusClass(pick.surplus)}>{signed(pick.surplus)}</span>
    </span>
  );
}

function PicksTable({ picks, pickCount }: { picks: DraftPickValue[]; pickCount: number }) {
  return (
    <div className={tableClass}>
      <table className="w-full text-left text-sm">
        <thead className={headClass}>
          <tr>
            <th className={`${cell} font-medium`}>Pick</th>
            <th className={`${cell} font-medium`}>Player</th>
            <th className={`${cell} font-medium`}>Drafted → finished</th>
            <th className={`${numberCell} font-medium`}>Points</th>
            <th className={`${numberCell} font-medium`}>Value</th>
            <th className={`${numberCell} font-medium`}>Expected</th>
            <th className={`${numberCell} font-medium`}>Surplus</th>
            <th className={`${numberCell} font-medium`}>League rank</th>
          </tr>
        </thead>
        <tbody className={bodyClass}>
          {picks.map((pick) => (
            <tr key={pick.pick}>
              <td className={`${cell} whitespace-nowrap`}>{pickLabel(pick)}</td>
              <td className={cell}>
                <PlayerName pick={pick} />
              </td>
              <td className={`${cell} whitespace-nowrap`}>{positionChange(pick)}</td>
              <td className={numberCell}>{pick.points.toFixed(1)}</td>
              <td className={numberCell}>{pick.valueOverReplacement.toFixed(1)}</td>
              <td className={`${numberCell} text-zinc-500`}>{pick.expectedValue.toFixed(1)}</td>
              <td className={`${numberCell} font-medium ${surplusClass(pick.surplus)}`}>
                {signed(pick.surplus)}
              </td>
              <td className={`${numberCell} text-zinc-500`}>
                {ordinal(pick.valueRank)} of {pickCount}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Method({ result }: { result: DraftAnalysisResponse }) {
  const basis = result.fitBasis === "cost" ? "price" : "pick number (log scale)";
  return (
    <details className="text-sm text-zinc-500">
      <summary className="cursor-pointer">How picks are scored</summary>
      <div className="mt-2 space-y-2">
        <p>
          <span className="font-medium text-foreground">Points</span> are Yahoo&apos;s fantasy
          points under this league&apos;s scoring, kickers and defenses included, through week{" "}
          {result.throughWeek}.{" "}
          <span className="font-medium text-foreground">Value</span> is points over the
          position&apos;s replacement level: the best player at the position, drafted or not, who
          wouldn&apos;t have made any team&apos;s starting lineup in hindsight (flex slots
          included). It is never below 0.{" "}
          <span className="font-medium text-foreground">Expected</span> is the value the same
          draft slot returned on average in this draft (a fit of value on {basis}, R² ={" "}
          {result.fitRSquared.toFixed(2)}).{" "}
          <span className="font-medium text-foreground">Surplus</span> = value − expected: above
          0 the pick beat its slot, below 0 it fell short.
        </p>
        <p>
          Replacement levels:{" "}
          {result.replacementLevels
            .map((level) => `${level.position} ${level.points.toFixed(1)}`)
            .join(", ")}
          . Updated every Tuesday during the season.
        </p>
      </div>
    </details>
  );
}
