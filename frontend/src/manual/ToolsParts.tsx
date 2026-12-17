import { Wrench } from "lucide-react";
import { SpecVerificationTag } from "@/components/Badges";
import { Icon } from "@/components/Icon";
import type { Part, PartUse, Tool, ToolUse } from "@/lib/types";

export function ToolList({ uses, tools, compact = false }: { uses: ToolUse[]; tools: Tool[]; compact?: boolean }) {
  const bySlug = Object.fromEntries(tools.map((t) => [t.slug, t]));
  if (!uses.length) return <p className="text-sm text-graphite">No tools needed.</p>;
  return (
    <ul className={compact ? "space-y-2" : "grid gap-3 sm:grid-cols-2"}>
      {uses.map((u) => {
        const t = bySlug[u.tool];
        return (
          <li key={u.tool} className="flex gap-3 rounded border border-graphite-line bg-surface p-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-paper">
              {t ? <Icon name={t.icon} size={18} /> : <Wrench size={18} aria-hidden="true" />}
            </span>
            <div className="min-w-0 text-sm">
              <p className="font-medium">
                {u.quantity > 1 && <span className="font-mono">{u.quantity}× </span>}
                {t?.name ?? u.tool}
              </p>
              {(u.purpose || t?.purpose) && <p className="text-graphite">{u.purpose || t?.purpose}</p>}
              {!compact && t?.specification && <p className="mt-1 font-mono text-xs text-graphite">{t.specification}</p>}
              {u.notes && <p className="mt-1 text-xs text-graphite">{u.notes}</p>}
              {!compact && (u.alternatives.length > 0 || (t?.alternatives.length ?? 0) > 0) && (
                <p className="mt-1 text-xs text-graphite">Alternatives: {[...u.alternatives, ...(t?.alternatives ?? [])].join("; ")}</p>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function PartList({ uses, parts }: { uses: PartUse[]; parts: Part[] }) {
  const bySlug = Object.fromEntries(parts.map((p) => [p.slug, p]));
  if (!uses.length) return <p className="text-sm text-graphite">No replacement parts needed.</p>;
  return (
    <ul className="space-y-3">
      {uses.map((u) => {
        const p = bySlug[u.part];
        return (
          <li key={u.part} className="rounded border border-graphite-line bg-surface p-3 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-medium">
                {u.quantity > 1 && <span className="font-mono">{u.quantity}× </span>}
                {p?.name ?? u.part}
                {p?.reference_number && <span className="ml-2 font-mono text-xs text-graphite">{p.reference_number}</span>}
              </p>
              {p && <SpecVerificationTag value={p.verification} />}
            </div>
            {p?.function && <p className="mt-1 text-graphite">{p.function}</p>}
            {p?.compatibility && <p className="mt-1"><span className="font-medium">Compatibility:</span> {p.compatibility}</p>}
            {p?.replacement_info && <p className="mt-1 text-graphite">{p.replacement_info}</p>}
            {u.notes && <p className="mt-1 text-graphite">{u.notes}</p>}
          </li>
        );
      })}
    </ul>
  );
}
