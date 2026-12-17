type SearchParams = Record<string, string | string[] | undefined>;

/** Seasons newest first, without duplicates. */
export function seasonsNewestFirst(seasons: Iterable<number>): number[] {
  return [...new Set(seasons)].sort((a, b) => b - a);
}

/**
 * Reads ?season=YYYY. A season with no leagues, or none at all, means the newest season
 * (`seasons` is newest first). Undefined only when there are no seasons.
 */
export function parseSeason(searchParams: SearchParams, seasons: number[]): number | undefined {
  const raw = searchParams.season;
  const value = Number(Array.isArray(raw) ? raw[0] : raw);
  return seasons.includes(value) ? value : seasons[0];
}

/** Link to the league list for a season; the newest season is the default, so it has no query. */
export function seasonHref(season: number, newest: number | undefined): string {
  return season === newest ? "/" : `/?season=${season}`;
}
