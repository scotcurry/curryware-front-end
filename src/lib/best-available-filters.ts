import {
  BEST_AVAILABLE_POSITIONS,
  type BestAvailablePosition,
  type BestAvailableSort,
} from "@/lib/java-api";

export interface BestAvailableFilters {
  /** undefined = all of QB, RB, WR and TE. */
  position?: BestAvailablePosition;
  sort: BestAvailableSort;
}

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Reads ?position= and ?sort= from the URL, ignoring values the API would reject. */
export function parseFilters(searchParams: SearchParams): BestAvailableFilters {
  const position = first(searchParams.position)?.toUpperCase();
  const sort = first(searchParams.sort);
  return {
    position: BEST_AVAILABLE_POSITIONS.find((p) => p === position),
    sort: sort === "per_game" ? "per_game" : "total",
  };
}

/** Link to the best-available tab with these filters; defaults are left out of the URL. */
export function filtersHref(leagueKey: string, filters: BestAvailableFilters): string {
  const query = new URLSearchParams();
  if (filters.position) query.set("position", filters.position);
  if (filters.sort !== "total") query.set("sort", filters.sort);
  const qs = query.toString();
  return `/leagues/${leagueKey}/best-available${qs ? `?${qs}` : ""}`;
}
