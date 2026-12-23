import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getBestAvailable,
  getLeagues,
  getDraftAnalysis,
  getOutStatusChanges,
  getPlayerSeason,
  getTeams,
  getTransactions,
  getTrendingAvailable,
  JavaApiError,
} from "./java-api";

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("JAVA_API_BASE_URL", "http://java.test:8080/");
});

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function respondWith(body: unknown, status = 200) {
  fetchMock.mockResolvedValueOnce(
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    }),
  );
}

function requestedUrl(): string {
  return String(fetchMock.mock.calls[0][0]);
}

describe("java-api", () => {
  it("calls the /v1 endpoints under JAVA_API_BASE_URL (trailing slash trimmed)", async () => {
    respondWith([]);
    await getLeagues();
    expect(requestedUrl()).toBe(
      "http://java.test:8080/v1/game_info/get_game_info",
    );
  });

  it("encodes the league key in the teams path", async () => {
    respondWith([]);
    await getTeams("461.l.394957");
    expect(requestedUrl()).toBe(
      "http://java.test:8080/v1/team_info/get_teams/461.l.394957",
    );
  });

  it("sends leagueId and a whole-second transactionTime", async () => {
    respondWith([]);
    await getTransactions(13407, 1735689600.9);
    const url = new URL(requestedUrl());
    expect(url.pathname).toBe("/v1/transactions/get_transactions");
    expect(url.searchParams.get("leagueId")).toBe("13407");
    expect(url.searchParams.get("transactionTime")).toBe("1735689600");
  });

  it("returns the parsed JSON body", async () => {
    const leagues = [{ leagueKey: "461.l.394957", season: 2025 }];
    respondWith(leagues);
    await expect(getLeagues()).resolves.toEqual(leagues);
  });

  it("raises JavaApiError with the status for non-2xx responses", async () => {
    respondWith({ error: "Database unavailable." }, 503);
    const error = await getLeagues().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(JavaApiError);
    expect(error).toMatchObject({ status: 503 });
  });

  it("keeps the Java API's error message as detail", async () => {
    respondWith(
      { error: "Scoring rules for league 470.l.838859 aren't loaded" },
      404,
    );
    const error = await getBestAvailable(470, 838859).catch((e: unknown) => e);
    expect(error).toMatchObject({
      status: 404,
      detail: "Scoring rules for league 470.l.838859 aren't loaded",
    });
  });

  it("leaves detail unset when the error body isn't JSON", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response("Bad Gateway", { status: 502 }),
    );
    const error = await getLeagues().catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 502, detail: undefined });
  });

  it("sends best-available ids and only the filters that are set", async () => {
    respondWith({ players: [] });
    await getBestAvailable(470, 838859);
    let url = new URL(requestedUrl());
    expect(url.pathname).toBe("/v1/player_info/get_best_available");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      gameId: "470",
      leagueId: "838859",
    });

    fetchMock.mockClear();
    respondWith({ players: [] });
    await getBestAvailable(470, 523652, {
      position: "RB",
      sort: "per_game",
      limit: 25,
      recentWeeks: 3,
      excludeOut: true,
    });
    url = new URL(requestedUrl());
    expect(Object.fromEntries(url.searchParams)).toEqual({
      gameId: "470",
      leagueId: "523652",
      position: "RB",
      sort: "per_game",
      limit: "25",
      recentWeeks: "3",
      excludeOut: "true",
    });
  });

  it("sends trending ids and only the filters that are set", async () => {
    respondWith({ players: [] });
    await getTrendingAvailable(470, 838859);
    let url = new URL(requestedUrl());
    expect(url.pathname).toBe("/v1/player_info/get_trending_available");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      gameId: "470",
      leagueId: "838859",
    });

    fetchMock.mockClear();
    respondWith({ players: [] });
    await getTrendingAvailable(470, 523652, {
      position: "WR",
      sort: "usage_1",
      limit: 25,
      excludeOut: true,
      minGames: 3,
    });
    url = new URL(requestedUrl());
    expect(Object.fromEntries(url.searchParams)).toEqual({
      gameId: "470",
      leagueId: "523652",
      position: "WR",
      sort: "usage_1",
      limit: "25",
      excludeOut: "true",
      minGames: "3",
    });
  });

  it("sends the league ids and weeks to the Out-changes endpoint", async () => {
    respondWith({ changes: [] });
    await getOutStatusChanges(470, 523652);
    let url = new URL(requestedUrl());
    expect(url.pathname).toBe("/v1/injury_report/get_out_changes");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      gameId: "470",
      leagueId: "523652",
    });

    fetchMock.mockClear();
    respondWith({ changes: [] });
    await getOutStatusChanges(470, 523652, { weeks: 3 });
    url = new URL(requestedUrl());
    expect(url.searchParams.get("weeks")).toBe("3");
  });

  it("sends the league ids and throughWeek to the draft-analysis endpoint", async () => {
    respondWith({ picks: [] });
    await getDraftAnalysis(470, 838859);
    let url = new URL(requestedUrl());
    expect(url.pathname).toBe("/v1/draft/get_draft_analysis");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      gameId: "470",
      leagueId: "838859",
    });

    fetchMock.mockClear();
    respondWith({ picks: [] });
    await getDraftAnalysis(470, 838859, { throughWeek: 10 });
    url = new URL(requestedUrl());
    expect(url.searchParams.get("throughWeek")).toBe("10");
  });

  it("sends the league ids and GSIS id to the player-season endpoint", async () => {
    respondWith({ weeks: [] });
    await getPlayerSeason(470, 523652, "00-0036355");
    const url = new URL(requestedUrl());
    expect(url.pathname).toBe("/v1/player_info/get_player_season");
    expect(url.searchParams.get("gameId")).toBe("470");
    expect(url.searchParams.get("leagueId")).toBe("523652");
    expect(url.searchParams.get("gsisId")).toBe("00-0036355");
  });

  it("raises JavaApiError when the request itself fails", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    await expect(getLeagues()).rejects.toThrow(/Java API request failed/);
  });

  it("raises JavaApiError when JAVA_API_BASE_URL is not set", async () => {
    vi.stubEnv("JAVA_API_BASE_URL", "");
    await expect(getLeagues()).rejects.toThrow(/JAVA_API_BASE_URL is not set/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
