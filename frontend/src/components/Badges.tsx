import { BadgeCheck, Clock, ShieldAlert, ShieldCheck, TriangleAlert, Users } from "lucide-react";
import { difficultyLabel, minutes, safetyLabel, verificationHelp, verificationLabel } from "@/lib/format";
import type { Difficulty, SafetyLevel, SpecVerification, Verification } from "@/lib/types";

const base = "inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-xs font-medium";

export function VerificationBadge({ value }: { value: Verification }) {
  const style = {
    verified: "bg-verified-soft text-verified",
    community: "bg-signal-soft text-signal",
    unreviewed: "bg-graphite-line text-graphite",
  }[value];
  const IconC = value === "verified" ? BadgeCheck : value === "community" ? Users : ShieldAlert;
  return (
    <span className={`${base} ${style}`} title={verificationHelp[value]}>
      <IconC size={13} /> {verificationLabel[value]}
    </span>
  );
}

export function DifficultyBadge({ value }: { value: Difficulty }) {
  const bars = { beginner: 1, moderate: 2, advanced: 3, expert: 4 }[value];
  return (
    <span className={`${base} bg-surface text-ink ring-1 ring-graphite-line`} aria-label={`Difficulty: ${difficultyLabel[value]}`}>
      <span className="flex gap-0.5" aria-hidden="true">
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className={`h-2.5 w-1 rounded-sm ${i <= bars ? "bg-ink" : "bg-graphite-line"}`} />
        ))}
      </span>
      {difficultyLabel[value]}
    </span>
  );
}

export function SafetyBadge({ value }: { value: SafetyLevel }) {
  const style = {
    low: "bg-surface text-graphite ring-1 ring-graphite-line",
    moderate: "bg-caution-soft text-caution",
    high: "bg-danger-soft text-danger",
    restricted: "bg-danger text-white",
  }[value];
  const IconC = value === "low" ? ShieldCheck : TriangleAlert;
  return (
    <span className={`${base} ${style}`}>
      <IconC size={13} /> {safetyLabel[value]}
    </span>
  );
}

export function TimeBadge({ min, max }: { min: number; max: number }) {
  return (
    <span className={`${base} bg-surface text-ink ring-1 ring-graphite-line`}>
      <Clock size={13} aria-hidden="true" /> {minutes(min, max)}
    </span>
  );
}

export function SpecVerificationTag({ value, source }: { value?: SpecVerification; source?: string | null }) {
  if (value === "sourced")
    return (
      <span className="text-xs text-verified" title={source ?? undefined}>
        Sourced{source ? `: ${source}` : ""}
      </span>
    );
  return <span className="text-xs font-medium text-caution">Requires verification</span>;
}
