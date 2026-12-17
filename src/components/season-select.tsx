"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { seasonHref } from "@/lib/season-filter";

/** Season dropdown for the league list; choosing a season navigates to `/?season=YYYY`. */
export function SeasonSelect({ seasons, selected }: { seasons: number[]; selected: number }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const newest = seasons[0];

  return (
    <label className="flex items-center gap-2 text-sm text-zinc-500">
      Season
      <select
        value={selected}
        disabled={pending}
        onChange={(event) => {
          const href = seasonHref(Number(event.target.value), newest);
          startTransition(() => router.push(href));
        }}
        className="rounded-md border border-black/10 bg-transparent px-2 py-1 text-zinc-900 disabled:opacity-60 dark:border-white/15 dark:text-zinc-100"
      >
        {seasons.map((season) => (
          <option key={season} value={season}>
            {season === newest ? `${season} (current)` : season}
          </option>
        ))}
      </select>
    </label>
  );
}
