import {
  BEST_AVAILABLE_POSITIONS,
  type BestAvailablePosition,
  type BestAvailableSort,
  TRENDING_SORTS,
  type TrendingSort,
} from "@/lib/java-api";

/**
 * The best-available tab's two views. "points" ranks by fantasy points; "trending" ranks by how
 * the last game and last 3 games played compare with the player's season average. Each view has
 * its own sorts, so `sort` depends on `view`.
 */
export type BestAvailableFilters =
  | {
      view: "points";
      /** undefined = all of QB, RB, WR and TE. */
      position?: BestAvailablePosition;
      sort: BestAvailableSort;
    }
  | {
      view: "trending";
      position?: BestAvailablePosition;
      sort: TrendingSort;
    };

export type BestAvailableView = BestAvailableFilters["view"];

type SearchParams = Record<string, string | string[] | undefined>;

const DEFAULT_SORT = { points: "total", trending: "points_3" } as const;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Reads ?view=, ?position= and ?sort= from the URL, ignoring values the API would reject. */
export function parseFilters(searchParams: SearchParams): BestAvailableFilters {
  const position = BEST_AVAILABLE_POSITIONS.find(
    (p) => p === first(searchParams.position)?.toUpperCase(),
  );
  const sort = first(searchParams.sort);
  if (first(searchParams.view) === "trending") {
    return {
      view: "trending",
      position,
      sort: TRENDING_SORTS.find((s) => s === sort) ?? DEFAULT_SORT.trending,
    };
  }
  return {
    view: "points",
    position,
    sort: sort === "per_game" ? "per_game" : DEFAULT_SORT.points,
  };
}

/** The filters for another view, keeping the position and using that view's default sort. */
export function withView(
  filters: BestAvailableFilters,
  view: BestAvailableView,
): BestAvailableFilters {
  return view === "trending"
    ? { view, position: filters.position, sort: DEFAULT_SORT.trending }
    : { view, position: filters.position, sort: DEFAULT_SORT.points };
}

/** Link to the best-available tab with these filters; defaults are left out of the URL. */
export function filtersHref(leagueKey: string, filters: BestAvailableFilters): string {
  const query = new URLSearchParams();
  if (filters.view !== "points") query.set("view", filters.view);
  if (filters.position) query.set("position", filters.position);
  if (filters.sort !== DEFAULT_SORT[filters.view]) query.set("sort", filters.sort);
  const qs = query.toString();
  return `/leagues/${leagueKey}/best-available${qs ? `?${qs}` : ""}`;
}
