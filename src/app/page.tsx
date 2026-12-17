import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ApiErrorNotice } from "@/components/api-error-notice";
import { SeasonSelect } from "@/components/season-select";
import { getLeagues, type League } from "@/lib/java-api";
import { parseSeason, seasonsNewestFirst } from "@/lib/season-filter";

// `searchParams` is request-time data, so it is only read inside <Suspense>.
export default function HomePage(props: PageProps<"/">) {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Leagues</h1>
      <Suspense fallback={<p className="text-zinc-500">Loading leagues…</p>}>
        <LeaguesForSeason searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

/** The leagues of one season: the newest by default, or an older one from ?season=YYYY. */
async function LeaguesForSeason({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const query = await searchParams;
  // Read JAVA_API_BASE_URL and fetch at request time, not during the build.
  await connection();

  let leagues: League[];
  try {
    leagues = await getLeagues();
  } catch (error) {
    return <ApiErrorNotice what="leagues" error={error} />;
  }

  const seasons = seasonsNewestFirst(leagues.map((league) => league.season));
  const season = parseSeason(query, seasons);
  if (season === undefined) {
    return <p className="text-zinc-500">No leagues are loaded.</p>;
  }
  const seasonLeagues = leagues.filter((league) => league.season === season);

  return (
    <section className="space-y-3">
      <SeasonSelect seasons={seasons} selected={season} />
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {seasonLeagues.map((league) => (
          <li key={league.leagueKey}>
            <Link
              href={`/leagues/${league.leagueKey}`}
              className="block rounded-lg border border-black/10 p-4 transition-colors hover:bg-black/[.03] dark:border-white/15 dark:hover:bg-white/[.06]"
            >
              <span className="block font-medium">{league.leagueName}</span>
              <span className="text-sm text-zinc-500">
                {league.numberOfTeams} teams · {league.leagueKey}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
