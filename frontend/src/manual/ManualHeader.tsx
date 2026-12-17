import { Link } from "react-router-dom";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DifficultyBadge, SafetyBadge, TimeBadge, VerificationBadge } from "@/components/Badges";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { kindLabel, date } from "@/lib/format";
import type { ManualDetail } from "@/lib/types";

export function SaveButton({ slug }: { slug: string }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const saved = useQuery({ queryKey: ["saved", user?.id], queryFn: () => api.get<string[]>("/me/saved"), enabled: Boolean(user) });
  const isSaved = saved.data?.includes(slug) ?? false;
  const toggle = useMutation({
    mutationFn: () => (isSaved ? api.del(`/me/saved/${slug}`) : api.put(`/me/saved/${slug}`)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["saved"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
  if (!user)
    return (
      <Link to={`/login?next=/m/${slug}`} className="btn-secondary">
        <Bookmark size={16} aria-hidden="true" /> Sign in to save
      </Link>
    );
  return (
    <button className="btn-secondary" onClick={() => toggle.mutate()} disabled={toggle.isPending} aria-pressed={isSaved}>
      {isSaved ? <BookmarkCheck size={16} aria-hidden="true" /> : <Bookmark size={16} aria-hidden="true" />}
      {isSaved ? "Saved" : "Save"}
    </button>
  );
}

export function Breadcrumbs({ manual }: { manual: ManualDetail }) {
  return (
    <nav aria-label="Breadcrumb" className="text-sm text-graphite">
      <ol className="flex flex-wrap items-center gap-1">
        <li><Link to="/explore">Explore</Link></li>
        {manual.category && (<><li aria-hidden="true">/</li><li><Link to={`/c/${manual.category.slug}`}>{manual.category.name}</Link></li></>)}
        {manual.product && (<><li aria-hidden="true">/</li><li><Link to={`/p/${manual.product.slug}`}>{manual.product.name}</Link></li></>)}
      </ol>
    </nav>
  );
}

export function ManualMeta({ manual }: { manual: ManualDetail }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <VerificationBadge value={manual.verification} />
      <DifficultyBadge value={manual.difficulty} />
      <SafetyBadge value={manual.safety_level} />
      <TimeBadge min={manual.est_minutes_min} max={manual.est_minutes_max} />
      <span className="chip">{kindLabel[manual.kind] ?? manual.kind}</span>
      <span className="text-xs text-graphite">Revision {manual.revision.number} · updated {date(manual.revision.created_at)}</span>
    </div>
  );
}
