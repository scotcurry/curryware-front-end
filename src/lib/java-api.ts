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
