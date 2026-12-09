import Image from "next/image";
import Link from "next/link";
import { playerHref } from "@/lib/player-season";

/** Headshot and name, linked to the player's season page when the API sent a GSIS id. */
export function PlayerCell({
  leagueKey,
  gsisId,
  fullName,
  headshotUrl,
}: {
  leagueKey: string;
  /** Older Java API builds don't send gsisId on best available; show the plain name then. */
  gsisId?: string;
  fullName: string;
  headshotUrl: string | null;
}) {
  return (
    <span className="flex items-center gap-2 whitespace-nowrap">
      {headshotUrl ? (
        <Image
          src={headshotUrl}
          alt=""
          width={28}
          height={28}
          className="size-7 rounded-full bg-black/5 object-cover dark:bg-white/10"
        />
      ) : (
        <span className="size-7 rounded-full bg-black/5 dark:bg-white/10" />
      )}
      {gsisId ? (
        <Link
          href={playerHref(leagueKey, gsisId, "best-available")}
          className="font-medium hover:underline"
        >
          {fullName}
        </Link>
      ) : (
        <span className="font-medium">{fullName}</span>
      )}
    </span>
  );
}
