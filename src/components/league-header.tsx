import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ApiErrorNotice } from "@/components/api-error-notice";
import { getLeagues, type League } from "@/lib/java-api";
import { leagueKeyFrom, type LeagueParams } from "@/lib/league-route";

/** League name and summary line. Render inside <Suspense>. */
export async function LeagueHeader({ params }: { params: LeagueParams }) {
  const leagueKey = await leagueKeyFrom(params);
  await connection();

  let league: League | undefined;
  try {
    league = (await getLeagues()).find((l) => l.leagueKey === leagueKey);
  } catch (error) {
    return <ApiErrorNotice what="the league" error={error} />;
  }
  if (!league) notFound();

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">{league.leagueName}</h1>
      <p className="text-sm text-zinc-500">
        {league.season} season · {league.numberOfTeams} teams · {league.leagueKey}
      </p>
    </div>
  );
}

export function LeagueHeaderFallback() {
  return <div className="h-12 w-64 rounded bg-black/5 dark:bg-white/10" />;
}
