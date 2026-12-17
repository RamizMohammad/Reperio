import { Link } from "react-router-dom";
import { kindLabel } from "@/lib/format";
import type { ManualCard as Card } from "@/lib/types";
import { DifficultyBadge, SafetyBadge, TimeBadge, VerificationBadge } from "./Badges";

export function ManualCard({ manual, compact = false }: { manual: Card; compact?: boolean }) {
  return (
    <article className="group relative flex h-full flex-col rounded border border-graphite-line bg-surface p-4 transition-shadow hover:shadow-md focus-within:ring-2 focus-within:ring-signal">
      <p className="font-mono text-xs uppercase tracking-wide text-graphite">
        {kindLabel[manual.kind] ?? manual.kind}
        {manual.product && <> · {manual.product.name}</>}
      </p>
      <h3 className="mt-1 font-serif text-lg leading-snug">
        <Link to={`/m/${manual.slug}`} className="after:absolute after:inset-0 focus:outline-none">
          {manual.title}
        </Link>
      </h3>
      {!compact && <p className="mt-2 line-clamp-3 text-sm text-graphite">{manual.summary}</p>}
      <div className="mt-auto flex flex-wrap gap-1.5 pt-3">
        <DifficultyBadge value={manual.difficulty} />
        <TimeBadge min={manual.est_minutes_min} max={manual.est_minutes_max} />
        {manual.safety_level !== "low" && <SafetyBadge value={manual.safety_level} />}
        {!compact && <VerificationBadge value={manual.verification} />}
      </div>
    </article>
  );
}

export function ManualGrid({ manuals, compact }: { manuals: Card[]; compact?: boolean }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {manuals.map((m) => (
        <li key={m.slug}>
          <ManualCard manual={m} compact={compact} />
        </li>
      ))}
    </ul>
  );
}
