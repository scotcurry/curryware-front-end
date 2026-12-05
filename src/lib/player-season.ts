import type { LeagueTab } from "@/components/league-tabs";
import type { GameStatus, PlayerWeek } from "@/lib/java-api";

type SearchParams = Record<string, string | string[] | undefined>;

/** The tabs that link to a player page, so it can link back. */
export type PlayerSource = Extract<LeagueTab, "best-available" | "injuries">;

const GSIS_ID = /^\d{2}-[0-9A-Za-z]{4,10}$/;

/** nflverse GSIS ids look like 00-0036355 (the Java API checks the same shape). */
export function isGsisId(value: string): boolean {
  return GSIS_ID.test(value);
}

/** Link to a player's season page, remembering which tab it came from. */
export function playerHref(leagueKey: string, gsisId: string, from?: PlayerSource): string {
  const base = `/leagues/${leagueKey}/players/${encodeURIComponent(gsisId)}`;
  return from ? `${base}?from=${from}` : base;
}

/** Reads ?from=best-available|injuries; anything else means no source tab. */
export function parseSource(searchParams: SearchParams): PlayerSource | undefined {
  const raw = searchParams.from;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return value === "best-available" || value === "injuries" ? value : undefined;
}

/** "week 5", "weeks 2–4", "weeks 2–4 and 7", "weeks 2, 5 and 9–10". */
export function formatWeeks(weeks: number[]): string {
  const sorted = [...new Set(weeks)].sort((a, b) => a - b);
  if (sorted.length === 0) return "";
  const ranges: string[] = [];
  let start = sorted[0];
  let end = start;
  for (const week of [...sorted.slice(1), Number.NaN]) {
    if (week === end + 1) {
      end = week;
      continue;
    }
    ranges.push(start === end ? String(start) : `${start}–${end}`);
    start = week;
    end = week;
  }
  const label = sorted.length === 1 ? "week" : "weeks";
  const list =
    ranges.length === 1
      ? ranges[0]
      : `${ranges.slice(0, -1).join(", ")} and ${ranges[ranges.length - 1]}`;
  return `${label} ${list}`;
}

/** The distinct injuries listed in the weeks the player was Out, in the order they appear. */
export function outInjuries(weeks: PlayerWeek[]): string[] {
  const injuries = new Set<string>();
  for (const week of weeks) {
    if (week.out && week.injury) injuries.add(week.injury);
  }
  return [...injuries];
}

export function gameStatusLabel(status: GameStatus): string {
  switch (status) {
    case "PLAYED":
      return "Played";
    case "DID_NOT_PLAY":
      return "Did not play";
    case "BYE":
      return "Bye";
    case "NOT_PLAYED_YET":
      return "Not played yet";
    case "UNKNOWN":
      return "No stats";
  }
}

/** "Did Not Participate In Practice" → "DNP"; the other common statuses shortened the same way. */
export function practiceLabel(status: string | null): string | null {
  if (!status) return null;
  const lower = status.toLowerCase();
  if (lower.startsWith("did not participate")) return "DNP in practice";
  if (lower.startsWith("limited")) return "Limited in practice";
  if (lower.startsWith("full")) return "Full practice";
  return status;
}
