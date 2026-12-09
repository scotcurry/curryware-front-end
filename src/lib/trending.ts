import type { TrendingPlayer, TrendingSort } from "@/lib/java-api";

/** The player's usage stat (carries for RBs, targets for WRs and TEs), or null for QBs. */
export function usageFor(player: TrendingPlayer): {
  label: string;
  season: number;
  lastGame: number;
  recent: number;
  trend1: number;
  trend3: number;
} | null {
  if (player.usageStat === "CARRIES") {
    return {
      label: "Carries",
      season: player.seasonCarriesPerGame,
      lastGame: player.lastGameCarries,
      recent: player.recentCarriesPerGame,
      trend1: player.carriesTrend1,
      trend3: player.carriesTrend3,
    };
  }
  if (player.usageStat === "TARGETS") {
    return {
      label: "Targets",
      season: player.seasonTargetsPerGame,
      lastGame: player.lastGameTargets,
      recent: player.recentTargetsPerGame,
      trend1: player.targetsTrend1,
      trend3: player.targetsTrend3,
    };
  }
  return null;
}

/** Button labels for the trending sorts, in display order. */
export const TRENDING_SORT_LABELS: Record<TrendingSort, string> = {
  points_3: "Points, last 3",
  points_1: "Points, last game",
  usage_3: "Usage, last 3",
  usage_1: "Usage, last game",
};

const sd = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
  signDisplay: "exceptZero",
});

/** Standard deviations from the season average, signed: "+2.4 sd", "-2.0 sd". */
export function formatStandardDeviations(value: number): string {
  return `${sd.format(value)} sd`;
}
