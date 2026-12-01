import Link from "next/link";
import { avatarColors, initials } from "@/lib/avatar";
import type { PublicProfile } from "@/lib/privacy/public-profile";
import { cn } from "./ui";

export function Avatar({ name, seed, size = 56 }: { name: string; seed: string; size?: number }) {
  const { bg, fg } = avatarColors(seed);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 56 56"
      role="img"
      aria-label={`Avatar for ${name}`}
      className="shrink-0 rounded-full ring-1 ring-line"
    >
      <rect width="56" height="56" rx="28" fill={bg} />
      <text
        x="50%"
        y="50%"
        dominantBaseline="central"
        textAnchor="middle"
        fontSize="20"
        fontWeight="600"
        fill={fg}
        fontFamily="Inter, system-ui, sans-serif"
      >
        {initials(name)}
      </text>
    </svg>
  );
}

export function ResearcherBadge({ programme, className }: { programme?: string | null; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full bg-lilac px-2.5 py-0.5 text-sm font-medium text-ink",
        className,
      )}
      title={programme ? `Buildemics Researcher, ${programme}` : "Buildemics Researcher"}
    >
      <svg aria-hidden viewBox="0 0 16 16" className="h-3.5 w-3.5 fill-deep">
        <path d="M8 1l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 10.8 4.2 12.8l.7-4.3-3.1-3 4.3-.6z" />
      </svg>
      Buildemics Researcher
    </span>
  );
}

/** Directory card. The whole card is one link with a visible focus ring. */
export function StudentCard({ p, featured = false }: { p: PublicProfile; featured?: boolean }) {
  return (
    <li className="list-none">
      <Link
        href={`/students/${p.slug}`}
        className={cn(
          "group flex h-full flex-col gap-3 rounded-2xl border p-5 transition duration-150 hover:-translate-y-0.5 hover:shadow-[0_8px_24px_-12px_rgba(47,26,163,0.35)] focus-visible:-translate-y-0.5",
          featured ? "border-lilac bg-lavender" : "border-line bg-white",
        )}
      >
        <div className="flex items-start gap-3">
          <Avatar name={p.fullName} seed={p.slug} />
          <div className="min-w-0">
            <h3 className="truncate text-base font-semibold text-ink group-hover:text-spark">{p.fullName}</h3>
            {p.grade !== null && <p className="text-sm text-muted">Grade {p.grade}</p>}
          </div>
        </div>
        {p.isBuildemicsResearcher && <ResearcherBadge programme={p.programmeName} className="self-start" />}
        {p.headline && <p className="line-clamp-2 text-sm text-ink">{p.headline}</p>}
        {p.skills.length > 0 && (
          <ul className="mt-auto flex flex-wrap gap-1.5" aria-label="Top skills">
            {p.skills.slice(0, 4).map((s) => (
              <li key={s} className="rounded-full border border-line bg-white px-2 py-0.5 text-sm text-ink">
                {s}
              </li>
            ))}
          </ul>
        )}
      </Link>
    </li>
  );
}
