// Typed client for curryware-java-api-server. Server-side only: it reads
// JAVA_API_BASE_URL, which is never exposed to the browser.
//
// In the cluster JAVA_API_BASE_URL is the internal Service
// (http://curryware-java-api-server-service:8080); for local development it is the
// public ingress (https://ubuntu-microk8s.curryware.org/java). See .env.development.

import { errorAttributes, logger } from "@/lib/logger";

const REQUEST_TIMEOUT_MS = 10_000;

/** One row of /v1/game_info/get_game_info (all_league_information). */
export interface League {
  leagueKey: string;
  gameId: number;
  leagueId: number;
  leagueName: string;
  leagueLogoUrl: string | null;
  numberOfTeams: number;
  season: number;
  startDate: string | null;
  endWeek: string | null;
  leagueUpdateTimestamp: string | null;
}

/** One row of /v1/team_info/get_teams/{leagueKey} (all_team_information). */
export interface Team {
  teamKey: string;
  teamId: number;
  leagueKey: string;
  teamName: string;
  teamLogo: string | null;
  managerNicknames: string | null;
  draftGrade: string | null;
  draftPosition: number | null;
  numberOfMoves: number | null;
  numberOfTrades: number | null;
  previousSeasonTeamRank: number | null;
}

/** One row of /v1/transactions/get_transactions (one player leg of a transaction). */
export interface Transaction {
  playerName: string;
  playerTeam: string | null;
  playerStatus: string | null;
  playerHeadshot: string | null;
  transactionType: string;
  destinationTeam: string | null;
  /** ISO 8601 timestamp, e.g. "2025-12-31T03:55:24Z". */
  transactionTime: string;
}

/** One player in /v1/player_info/get_best_available. */
export interface BestAvailablePlayer {
  /** nflverse GSIS id, the key for getPlayerSeason. Missing from Java API builds before it was added. */
  gsisId?: string;
  yahooPlayerId: number;
  fullName: string;
  position: string;
  team: string | null;
  headshotUrl: string | null;
  totalPoints: number;
  gamesPlayed: number;
  pointsPerGame: number;
  /** Points, games and points per game in recentFromWeek–toWeek. */
  recentPoints: number;
  recentGamesPlayed: number;
  /** null when the player has no games in the recent window. */
  recentPointsPerGame: number | null;
}

/** Response of /v1/player_info/get_best_available. */
export interface BestAvailableResponse {
  gameId: number;
  leagueId: number;
  season: number;
  /** First and last regular-season week included in the totals. */
  fromWeek: number;
  toWeek: number;
  /** First week of each player's recent* fields (the recent window also ends at toWeek). */
  recentFromWeek: number;
  /** ISO 8601 time the league's available-players list was last loaded. */
  availableAsOf: string;
  /** Players Yahoo lists as available, including positions without stats. */
  availablePlayerCount: number;
  /** Available QBs, RBs, WRs and TEs that have stats this season. */
  matchedPlayerCount: number;
  /** Available players (for the position filter) who are Out or on a reserve list such as IR. */
  outPlayerCount: number;
  /** Whether those Out players were left out of players. */
  outPlayersExcluded: boolean;
  /** League scoring stat ids the calculation can't count yet. */
  unscoredStatIds: number[];
  players: BestAvailablePlayer[];
}

export const BEST_AVAILABLE_POSITIONS = ["QB", "RB", "WR", "TE"] as const;
export type BestAvailablePosition = (typeof BEST_AVAILABLE_POSITIONS)[number];
export type BestAvailableSort = "total" | "per_game";

/** A game whose points were unusually high or low for the player. */
export interface UnusualWeek {
  week: number;
  points: number;
  /** Standard deviations from the season average: positive above it, negative below. */
  standardDeviations: number;
}

/** carries for RBs, targets for WRs and TEs; null for QBs. */
export type UsageStat = "CARRIES" | "TARGETS";

/**
 * One player in /v1/player_info/get_trending_available. Averages and trends count only games the
 * player played. A trend is the recent value minus the full-season per-game average (positive =
 * trending up): *Trend1 uses the last game played, *Trend3 the last recentGamesPlayed (up to 3).
 */
export interface TrendingPlayer {
  gsisId: string;
  yahooPlayerId: number;
  fullName: string;
  position: string;
  team: string | null;
  headshotUrl: string | null;
  gamesPlayed: number;
  seasonPointsPerGame: number;
  seasonCarriesPerGame: number;
  seasonTargetsPerGame: number;
  /** Sample standard deviation of points per game played; null with one game. */
  seasonPointsStdDev: number | null;
  /** Games unusualZScore or more standard deviations from the season average, in week order. */
  unusualWeeks: UnusualWeek[];
  lastGameWeek: number;
  lastGamePoints: number;
  lastGameCarries: number;
  lastGameTargets: number;
  /** The last recentGamesPlayed games run from this week to lastGameWeek. */
  recentFromWeek: number;
  recentGamesPlayed: number;
  recentPointsPerGame: number;
  recentCarriesPerGame: number;
  recentTargetsPerGame: number;
  pointsTrend1: number;
  pointsTrend3: number;
  carriesTrend1: number;
  carriesTrend3: number;
  targetsTrend1: number;
  targetsTrend3: number;
  usageStat: UsageStat | null;
  usageTrend1: number | null;
  usageTrend3: number | null;
}

/** Response of /v1/player_info/get_trending_available. */
export interface TrendingAvailableResponse {
  gameId: number;
  leagueId: number;
  season: number;
  /** Latest regular-season week with any stats (may be in progress). */
  latestWeek: number;
  /** Players whose last game was before this week are left out. */
  activeFromWeek: number;
  /** Games in the *3 window. */
  recentGames: number;
  /** Standard deviations from the season average that make a game unusual (2.0). */
  unusualZScore: number;
  /** Players with fewer games this season are left out. */
  minGames: number;
  availableAsOf: string;
  outPlayerCount: number;
  outPlayersExcluded: boolean;
  unscoredStatIds: number[];
  players: TrendingPlayer[];
}

export const TRENDING_SORTS = [
  "points_3",
  "points_1",
  "usage_3",
  "usage_1",
] as const;
export type TrendingSort = (typeof TRENDING_SORTS)[number];

/** One player in /v1/injury_report/get_out_changes. */
export interface OutStatusChange {
  /** ON: newly Out this week; OFF: Out last report, not Out on this one. */
  direction: OutDirection;
  /** NFL week of the newer report. */
  week: number;
  /** The team's previous week with a final report (skips byes); null for its first. */
  previousWeek: number | null;
  gsisId: string;
  /** Null for kickers and players without a Yahoo id mapping. */
  yahooPlayerId: number | null;
  fullName: string;
  position: string;
  team: string | null;
  headshotUrl: string | null;
  previousStatus: string | null;
  /** False when the player wasn't on the previous report at all. */
  onPreviousReport: boolean;
  currentStatus: string | null;
  /** False when the player is off this week's report (cleared, IR or released). */
  onCurrentReport: boolean;
  injury: string | null;
  /** ISO 8601 time the hourly sync recorded the newer status, when known. */
  detectedAt: string | null;
  /** Null when unknown (no waiver list loaded, or no Yahoo id). */
  availableInLeague: boolean | null;
}

/** Response of /v1/injury_report/get_out_changes. */
export interface OutStatusChangesResponse {
  gameId: number;
  leagueId: number;
  season: number;
  fromWeek: number;
  toWeek: number;
  /** ISO 8601 time the league's waiver list was loaded, or null. */
  availableAsOf: string | null;
  changes: OutStatusChange[];
}

export type OutDirection = "ON" | "OFF";

/** One draft pick in /v1/draft/get_draft_analysis, judged by what its player has scored. */
export interface DraftPickValue {
  pick: number;
  round: number;
  teamKey: string;
  teamName: string | null;
  /** The team of the account that loads the league. */
  myTeam: boolean;
  playerId: number;
  playerName: string | null;
  position: string | null;
  nflTeam: string | null;
  headshotUrl: string | null;
  /** Auction price; null in a snake draft. */
  cost: number | null;
  /** Place among the position's picks: 3 is the third RB taken. */
  positionDrafted: number;
  /** Place by points among every player at the position; null when he has no points. */
  positionFinish: number | null;
  /** Yahoo-scored fantasy points through `throughWeek`. */
  points: number;
  /** Points over the position's replacement level, at least 0. */
  valueOverReplacement: number;
  /** What the pick's draft slot returned on average in this draft. */
  expectedValue: number;
  /** valueOverReplacement − expectedValue. */
  surplus: number;
  /** 1 for the league's biggest surplus. */
  valueRank: number;
}

/** One team's draft, added up over its picks. */
export interface TeamDraftValue {
  teamKey: string;
  teamName: string | null;
  managerNames: string | null;
  myTeam: boolean;
  /** 1 for the biggest total surplus. */
  rank: number;
  picks: number;
  totalPoints: number;
  totalValue: number;
  totalExpectedValue: number;
  totalSurplus: number;
  bestPick: DraftPickValue;
  worstPick: DraftPickValue;
}

/** A position's replacement level: the points of its best player who wouldn't have started. */
export interface ReplacementLevel {
  position: string;
  points: number;
  starters: number;
}

/** Response of /v1/draft/get_draft_analysis. */
export interface DraftAnalysisResponse {
  gameId: number;
  leagueId: number;
  leagueName: string | null;
  season: number | null;
  draftType: "snake" | "auction";
  teamCount: number;
  /** Points are summed over weeks 1..throughWeek. */
  throughWeek: number;
  latestLoadedWeek: number;
  /** ISO 8601 time the latest weekly points were written. */
  pointsLoadedAt: string | null;
  /** Null when no team is marked as the loading account's. */
  myTeamKey: string | null;
  /** "ln(pick)", or "cost" in an auction. */
  fitBasis: string;
  fitIntercept: number;
  fitSlope: number;
  fitRSquared: number;
  replacementLevels: ReplacementLevel[];
  /** The league's 3 biggest surpluses, best first. */
  bestPicks: DraftPickValue[];
  /** The league's 3 smallest surpluses, worst first. */
  worstPicks: DraftPickValue[];
  /** Ranked by total surplus. */
  teams: TeamDraftValue[];
  /** Every pick, in pick order. */
  picks: DraftPickValue[];
}

/**
 * PLAYED: the player has stats for the week. DID_NOT_PLAY: the team played without the player.
 * BYE: the team had no game. NOT_PLAYED_YET: the latest week with stats or later, no game yet.
 * UNKNOWN: the team played, but the player isn't on a loaded roster, so there are no stats to tell.
 */
export type GameStatus = "PLAYED" | "DID_NOT_PLAY" | "BYE" | "NOT_PLAYED_YET" | "UNKNOWN";

/** One regular-season week in /v1/player_info/get_player_season. */
export interface PlayerWeek {
  week: number;
  team: string | null;
  /** Null on a bye or before the team has played. */
  opponent: string | null;
  gameStatus: GameStatus;
  /** League fantasy points; null unless the player played and the league's scoring is loaded. */
  points: number | null;
  // Box score, null unless the player played.
  completions: number | null;
  attempts: number | null;
  passingYards: number | null;
  passingTds: number | null;
  interceptions: number | null;
  carries: number | null;
  rushingYards: number | null;
  rushingTds: number | null;
  receptions: number | null;
  targets: number | null;
  receivingYards: number | null;
  receivingTds: number | null;
  fumblesLost: number | null;
  onInjuryReport: boolean;
  /** Questionable, Doubtful or Out; only set on the team's final report of the week. */
  reportStatus: string | null;
  injury: string | null;
  practiceStatus: string | null;
  /** reportStatus is Out. */
  out: boolean;
}

/** Response of /v1/player_info/get_player_season. */
export interface PlayerSeasonResponse {
  gameId: number;
  leagueId: number;
  season: number;
  gsisId: string;
  yahooPlayerId: number | null;
  fullName: string;
  position: string;
  team: string | null;
  headshotUrl: string | null;
  /** Current nflverse roster status, e.g. ACT, RES, INA. */
  rosterStatus: string | null;
  /** On a reserve list such as IR now (rosterStatus RES). */
  onReserve: boolean;
  /**
   * False when the player isn't on a loaded nflverse roster (released, or a kicker): name and
   * team come from the injury report, and no stats are loaded.
   */
  onRoster: boolean;
  latestStatsWeek: number | null;
  /** False when the league's scoring rules aren't loaded (points are null). */
  scoringLoaded: boolean;
  gamesPlayed: number;
  totalPoints: number | null;
  pointsPerGame: number | null;
  /** Weeks the team played without the player. */
  gamesMissed: number;
  /** Weeks the player was Out on the team's final injury report. */
  outWeeks: number[];
  weeks: PlayerWeek[];
}

export class JavaApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    /** The Java API's own `{"error": "..."}` message, when it sent one. */
    readonly detail?: string,
  ) {
    super(message);
    this.name = "JavaApiError";
  }
}

function baseUrl(): string {
  const url = process.env.JAVA_API_BASE_URL;
  if (!url) {
    throw new JavaApiError("JAVA_API_BASE_URL is not set");
  }
  return url.replace(/\/+$/, "");
}

async function getJson<T>(path: string): Promise<T> {
  const url = `${baseUrl()}${path}`;
  const started = performance.now();
  const elapsedMs = () => Math.round(performance.now() - started);

  let response: Response;
  try {
    response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    logger.warn(
      {
        ...errorAttributes(error),
        java_api: { path, duration_ms: elapsedMs() },
      },
      "Java API request failed",
    );
    throw new JavaApiError(
      `Java API request failed: ${path} (${error instanceof Error ? error.message : String(error)})`,
    );
  }
  if (!response.ok) {
    const detail = await errorDetail(response);
    logger.warn(
      { java_api: { path, status: response.status, duration_ms: elapsedMs() } },
      "Java API returned an error status",
    );
    throw new JavaApiError(
      `Java API returned ${response.status} for ${path}`,
      response.status,
      detail,
    );
  }
  const body = (await response.json()) as T;
  logger.debug(
    { java_api: { path, status: response.status, duration_ms: elapsedMs() } },
    "Java API request succeeded",
  );
  return body;
}

async function errorDetail(response: Response): Promise<string | undefined> {
  try {
    const body: unknown = await response.json();
    if (body && typeof body === "object" && "error" in body) {
      const { error } = body as { error: unknown };
      return typeof error === "string" ? error : undefined;
    }
  } catch {
    // Not JSON; the status alone describes the failure.
  }
  return undefined;
}

export function getLeagues(): Promise<League[]> {
  return getJson<League[]>("/v1/game_info/get_game_info");
}

export function getTeams(leagueKey: string): Promise<Team[]> {
  return getJson<Team[]>(
    `/v1/team_info/get_teams/${encodeURIComponent(leagueKey)}`,
  );
}

/** Transactions for a league since a Unix time in seconds (0 = all). */
export function getTransactions(
  leagueId: number,
  sinceUnixSeconds = 0,
): Promise<Transaction[]> {
  const query = new URLSearchParams({
    leagueId: String(leagueId),
    transactionTime: String(Math.floor(sinceUnixSeconds)),
  });
  return getJson<Transaction[]>(`/v1/transactions/get_transactions?${query}`);
}

/** The league's best available QBs, RBs, WRs and TEs, scored with its own rules. */
export function getBestAvailable(
  gameId: number,
  leagueId: number,
  options: {
    position?: BestAvailablePosition;
    sort?: BestAvailableSort;
    limit?: number;
    /** Weeks in each player's recent* fields (the API defaults to 3). */
    recentWeeks?: number;
    /** Leave out players who are Out or on a reserve list. */
    excludeOut?: boolean;
  } = {},
): Promise<BestAvailableResponse> {
  const query = new URLSearchParams({
    gameId: String(gameId),
    leagueId: String(leagueId),
  });
  if (options.position) query.set("position", options.position);
  if (options.sort) query.set("sort", options.sort);
  if (options.limit) query.set("limit", String(options.limit));
  if (options.recentWeeks)
    query.set("recentWeeks", String(options.recentWeeks));
  if (options.excludeOut) query.set("excludeOut", "true");
  return getJson<BestAvailableResponse>(
    `/v1/player_info/get_best_available?${query}`,
  );
}

/** The league's available players trending up over their last game and last 3 games played. */
export function getTrendingAvailable(
  gameId: number,
  leagueId: number,
  options: {
    position?: BestAvailablePosition;
    sort?: TrendingSort;
    limit?: number;
    /** Leave out players who are Out or on a reserve list. */
    excludeOut?: boolean;
    /** Minimum games played this season (the API defaults to 4). */
    minGames?: number;
  } = {},
): Promise<TrendingAvailableResponse> {
  const query = new URLSearchParams({
    gameId: String(gameId),
    leagueId: String(leagueId),
  });
  if (options.position) query.set("position", options.position);
  if (options.sort) query.set("sort", options.sort);
  if (options.limit) query.set("limit", String(options.limit));
  if (options.excludeOut) query.set("excludeOut", "true");
  if (options.minGames) query.set("minGames", String(options.minGames));
  return getJson<TrendingAvailableResponse>(
    `/v1/player_info/get_trending_available?${query}`,
  );
}

/** Players who went onto or came off injury-report Out in the latest final report weeks. */
export function getOutStatusChanges(
  gameId: number,
  leagueId: number,
  options: { weeks?: number } = {},
): Promise<OutStatusChangesResponse> {
  const query = new URLSearchParams({
    gameId: String(gameId),
    leagueId: String(leagueId),
  });
  if (options.weeks) query.set("weeks", String(options.weeks));
  return getJson<OutStatusChangesResponse>(
    `/v1/injury_report/get_out_changes?${query}`,
  );
}

/** A league's draft judged by its picks' points: best and worst picks, teams ranked, every pick. */
export function getDraftAnalysis(
  gameId: number,
  leagueId: number,
  options: { throughWeek?: number } = {},
): Promise<DraftAnalysisResponse> {
  const query = new URLSearchParams({
    gameId: String(gameId),
    leagueId: String(leagueId),
  });
  if (options.throughWeek) query.set("throughWeek", String(options.throughWeek));
  return getJson<DraftAnalysisResponse>(`/v1/draft/get_draft_analysis?${query}`);
}

/** One player's regular season in a league, week by week, including injury report status. */
export function getPlayerSeason(
  gameId: number,
  leagueId: number,
  gsisId: string,
): Promise<PlayerSeasonResponse> {
  const query = new URLSearchParams({
    gameId: String(gameId),
    leagueId: String(leagueId),
    gsisId,
  });
  return getJson<PlayerSeasonResponse>(
    `/v1/player_info/get_player_season?${query}`,
  );
}
