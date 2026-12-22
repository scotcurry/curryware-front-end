import type { DraftAnalysisResponse, DraftPickValue } from "@/lib/java-api";

type SearchParams = Record<string, string | string[] | undefined>;

const TEAM_KEY = /^\d+\.l\.\d+\.t\.\d+$/;

/** Reads ?team=<team key>, the team whose picks are listed; anything else means the default team. */
export function parseTeam(searchParams: SearchParams): string | undefined {
  const raw = searchParams.team;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return value && TEAM_KEY.test(value) ? value : undefined;
}

/** Link to the draft tab, listing one team's picks or (undefined) the default team's. */
export function draftHref(leagueKey: string, teamKey?: string): string {
  const base = `/leagues/${leagueKey}/draft`;
  return teamKey ? `${base}?team=${encodeURIComponent(teamKey)}` : base;
}

/**
 * The team whose picks are listed: the requested team if it is in the league, else the loading
 * account's own team, else the top-ranked team.
 */
export function selectedTeamKey(
  result: Pick<DraftAnalysisResponse, "teams" | "myTeamKey">,
  requested: string | undefined,
): string | undefined {
  if (requested && result.teams.some((team) => team.teamKey === requested)) return requested;
  return result.myTeamKey ?? result.teams[0]?.teamKey;
}

/** A value with its sign, one decimal: +12.3, −4.0 (a real minus sign), 0.0. */
export function signed(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  if (rounded > 0) return `+${rounded.toFixed(1)}`;
  if (rounded < 0) return `−${Math.abs(rounded).toFixed(1)}`;
  return "0.0";
}

/** Where the player was drafted and finished at his position: "RB35 → RB2". */
export function positionChange(
  pick: Pick<DraftPickValue, "position" | "positionDrafted" | "positionFinish">,
): string {
  const position = pick.position ?? "?";
  const finish = pick.positionFinish ? `${position}${pick.positionFinish}` : "—";
  return `${position}${pick.positionDrafted} → ${finish}`;
}

/** "Rd 13, #125", or the price in an auction. */
export function pickLabel(pick: Pick<DraftPickValue, "round" | "pick" | "cost">): string {
  return pick.cost !== null ? `$${pick.cost}` : `Rd ${pick.round}, #${pick.pick}`;
}

/** Tailwind classes that color a surplus: green above 0, red below. */
export function surplusClass(value: number): string {
  if (value >= 0.05) return "text-green-700 dark:text-green-400";
  if (value <= -0.05) return "text-red-700 dark:text-red-400";
  return "text-zinc-500";
}

/** 1st, 2nd, 3rd, 4th, 11th, 12th, 13th, 21st, ... */
export function ordinal(n: number): string {
  const lastTwo = n % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return `${n}th`;
  const suffixes: Record<number, string> = { 1: "st", 2: "nd", 3: "rd" };
  const suffix = suffixes[n % 10] ?? "th";
  return `${n}${suffix}`;
}
