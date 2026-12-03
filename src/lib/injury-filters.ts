import type { OutDirection } from "@/lib/java-api";

type SearchParams = Record<string, string | string[] | undefined>;

/** Reads ?direction=on|off (any case); anything else means both directions. */
export function parseDirection(searchParams: SearchParams): OutDirection | undefined {
  const raw = searchParams.direction;
  const value = (Array.isArray(raw) ? raw[0] : raw)?.toUpperCase();
  return value === "ON" || value === "OFF" ? value : undefined;
}

/** Link to the injuries tab, showing one direction or (undefined) both. */
export function injuriesHref(leagueKey: string, direction?: OutDirection): string {
  const base = `/leagues/${leagueKey}/injuries`;
  return direction ? `${base}?direction=${direction.toLowerCase()}` : base;
}

/**
 * How a report status reads in the table. A null status means either the player was listed
 * with no game status, or wasn't on the report at all.
 */
export function statusLabel(status: string | null, onReport: boolean): string {
  if (status) return status;
  return onReport ? "No status" : "Not on report";
}
