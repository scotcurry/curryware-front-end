import { notFound } from "next/navigation";
import { isLeagueKey } from "@/lib/league-key";

export type LeagueParams = PageProps<"/leagues/[leagueKey]">["params"];

/** The validated league key from the route, or the 404 page. */
export async function leagueKeyFrom(params: LeagueParams): Promise<string> {
  const { leagueKey } = await params;
  const decoded = decodeURIComponent(leagueKey);
  if (!isLeagueKey(decoded)) notFound();
  return decoded;
}
