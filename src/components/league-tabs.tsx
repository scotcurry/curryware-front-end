import Link from "next/link";
import { leagueKeyFrom, type LeagueParams } from "@/lib/league-route";

export type LeagueTab = "overview" | "best-available" | "injuries" | "draft";

const TABS: { tab: LeagueTab; label: string; path: string }[] = [
  { tab: "overview", label: "Overview", path: "" },
  { tab: "best-available", label: "Best available", path: "/best-available" },
  { tab: "injuries", label: "Injuries", path: "/injuries" },
  { tab: "draft", label: "Draft", path: "/draft" },
];

/**
 * Tabs for the league pages. Each page passes its own tab as `active` (none on pages that
 * aren't a tab, such as a player), so this stays a Server Component (no usePathname).
 * Render inside <Suspense>: it reads `params`.
 */
export async function LeagueTabs({
  params,
  active,
}: {
  params: LeagueParams;
  active?: LeagueTab;
}) {
  const leagueKey = await leagueKeyFrom(params);
  return <TabBar leagueKey={leagueKey} active={active} />;
}

/** Fallback while `params` resolves: the same tabs, without links. */
export function LeagueTabsFallback({ active }: { active?: LeagueTab }) {
  return <TabBar active={active} />;
}

function TabBar({ leagueKey, active }: { leagueKey?: string; active?: LeagueTab }) {
  return (
    <nav aria-label="League sections" className="border-b border-black/10 dark:border-white/15">
      <ul className="-mb-px flex gap-6 text-sm">
        {TABS.map(({ tab, label, path }) => {
          const selected = tab === active;
          const className = `inline-block border-b-2 pb-2 ${
            selected
              ? "border-foreground font-medium text-foreground"
              : "border-transparent text-zinc-500 hover:text-foreground"
          }`;
          return (
            <li key={tab}>
              {leagueKey ? (
                <Link
                  href={`/leagues/${leagueKey}${path}`}
                  aria-current={selected ? "page" : undefined}
                  className={className}
                >
                  {label}
                </Link>
              ) : (
                <span className={className}>{label}</span>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
