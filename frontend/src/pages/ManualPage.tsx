import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BookOpenCheck, ExternalLink, ListChecks, Play, RotateCcw } from "lucide-react";
import { ManualGrid } from "@/components/ManualCard";
import { SpecVerificationTag } from "@/components/Badges";
import { ErrorState, Loading, SectionHeader } from "@/components/States";
import { api } from "@/lib/api";
import { useDocumentTitle } from "@/lib/hooks";
import { useManualProgress } from "@/lib/progress";
import type { ManualCard } from "@/lib/types";
import { Breadcrumbs, ManualMeta, SaveButton } from "@/manual/ManualHeader";
import { SafetyGates, SafetySummary } from "@/manual/SafetyPanel";
import { StepView } from "@/manual/StepView";
import { PartList, ToolList } from "@/manual/ToolsParts";
import { useManual } from "@/manual/useManual";
import { verificationHelp } from "@/lib/format";

export default function ManualPage() {
  const { manual: slug } = useParams();
  const q = useManual(slug);
  const m = q.data;
  const progress = useManualProgress(m);
  const nav = useNavigate();
  const [showAll, setShowAll] = useState(false);
  const related = useQuery({ queryKey: ["related", slug], queryFn: () => api.get<ManualCard[]>(`/manuals/${slug}/related`), enabled: Boolean(m) });
  useDocumentTitle(m?.title);

  if (q.isLoading) return <div className="page py-16"><Loading label="Loading manual" /></div>;
  if (q.error || !m) return <div className="page py-16"><ErrorState error={q.error} retry={() => q.refetch()} /></div>;

  const c = m.content;
  const gates = c.safety.gates;
  const gatesOk = progress.allGatesOk();
  const done = progress.state?.completed.length ?? 0;
  const started = Boolean(progress.state);
  const resumeAt = Math.min(progress.state?.current ?? 1, c.steps.length);

  return (
    <div className="page py-8 md:py-12">
      <Breadcrumbs manual={m} />
      <header className="mt-4 max-w-prose">
        <h1 className="font-serif text-3xl leading-tight md:text-5xl">{m.title}</h1>
        <p className="mt-3 text-lg text-graphite">{m.summary}</p>
        <div className="mt-4"><ManualMeta manual={m} /></div>
        <p className="mt-2 text-xs text-graphite">{verificationHelp[m.verification]}</p>
      </header>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        {gatesOk ? (
          <Link to={`/m/${m.slug}/step/${started ? resumeAt : 1}`} className="btn-primary">
            <Play size={16} aria-hidden="true" /> {started ? `Resume at step ${resumeAt}` : "Start repair"}
          </Link>
        ) : (
          <a href="#gates-h" className="btn-primary"><Play size={16} aria-hidden="true" /> Start repair</a>
        )}
        <button className="btn-secondary" onClick={() => setShowAll(!showAll)} aria-expanded={showAll}>
          <ListChecks size={16} aria-hidden="true" /> {showAll ? "Hide all steps" : "View all steps"}
        </button>
        <SaveButton slug={m.slug} />
        {started && (
          <button className="btn-secondary" onClick={() => progress.reset()}>
            <RotateCcw size={16} aria-hidden="true" /> Reset progress
          </button>
        )}
        {started && <span className="text-sm text-graphite">{done} of {c.steps.length} steps done</span>}
      </div>
      {progress.outdated && (
        <p className="mt-3 rounded border border-caution/40 bg-caution-soft p-3 text-sm">
          This manual was updated since you started. Your progress is kept, but check earlier steps against the new revision.
        </p>
      )}

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-10">
          {(c.problem_description || c.objective) && (
            <section aria-labelledby="ov-h">
              <SectionHeader id="ov-h" title="Overview" />
              {c.problem_description && <p className="leading-relaxed">{c.problem_description}</p>}
              {c.objective && <p className="mt-3 leading-relaxed"><span className="font-medium">Goal: </span>{c.objective}</p>}
              {(c.scope.covers.length > 0 || c.scope.excludes.length > 0) && (
                <div className="mt-4 grid gap-4 sm:grid-cols-2 text-sm">
                  {c.scope.covers.length > 0 && <div><p className="eyebrow">Covers</p><ul className="mt-2 list-disc space-y-1 pl-5">{c.scope.covers.map((x, i) => <li key={i}>{x}</li>)}</ul></div>}
                  {c.scope.excludes.length > 0 && <div><p className="eyebrow">Not covered</p><ul className="mt-2 list-disc space-y-1 pl-5">{c.scope.excludes.map((x, i) => <li key={i}>{x}</li>)}</ul></div>}
                </div>
              )}
            </section>
          )}

          <SafetySummary safety={c.safety} />
          {gates.length > 0 && (
            <SafetyGates
              gates={gates}
              acknowledged={progress.state?.gates ?? []}
              onAccept={async (ids) => {
                await progress.acknowledge(ids);
                nav(`/m/${m.slug}/step/${started ? resumeAt : 1}`);
              }}
            />
          )}

          {c.prerequisites.length > 0 && (
            <section aria-labelledby="pre-h">
              <SectionHeader id="pre-h" title="Before you begin" />
              <ul className="list-check space-y-2">{c.prerequisites.map((p, i) => <li key={i}>{p}</li>)}</ul>
            </section>
          )}

          <section aria-labelledby="tools-h">
            <SectionHeader id="tools-h" title="Tools" />
            <ToolList uses={c.tools} tools={m.tools} />
          </section>

          <section aria-labelledby="parts-h">
            <SectionHeader id="parts-h" title="Parts" />
            <PartList uses={c.parts} parts={m.parts} />
          </section>

          <section aria-labelledby="steps-h">
            <SectionHeader id="steps-h" title={`Procedure · ${c.steps.length} steps`} />
            {showAll && gatesOk ? (
              <div className="space-y-16">
                {c.steps.map((s, i) => (
                  <div key={i} className="border-t border-graphite-line pt-8">
                    <StepView manual={m} step={s} index={i} autoplay={false} />
                  </div>
                ))}
              </div>
            ) : (
              <ol className="divide-y divide-graphite-line rounded border border-graphite-line bg-surface">
                {c.steps.map((s, i) => (
                  <li key={i} className="flex items-start gap-4 p-4">
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-xs ${progress.isDone(i + 1) ? "bg-verified text-white" : "bg-paper"}`}>{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      {gatesOk ? <Link to={`/m/${m.slug}/step/${i + 1}`} className="font-medium">{s.title}</Link> : <span className="font-medium">{s.title}</span>}
                      {s.objective && <p className="text-sm text-graphite">{s.objective}</p>}
                    </div>
                    {s.warnings.some((w) => w.level === "danger") && <span className="chip !border-danger/40 !text-danger">Danger</span>}
                  </li>
                ))}
              </ol>
            )}
            {showAll && !gatesOk && <p className="mt-3 text-sm text-graphite">Confirm the safety checks above to see the full procedure.</p>}
          </section>
        </div>

        <aside className="space-y-6">
          {m.product && (
            <div className="card p-4">
              <p className="eyebrow">Product</p>
              <Link to={`/p/${m.product.slug}`} className="mt-1 block font-medium">{m.product.name}</Link>
              {m.product.model_number && <p className="font-mono text-xs text-graphite">{m.product.model_number}</p>}
            </div>
          )}
          {c.specifications.length > 0 && (
            <div className="card p-4">
              <p className="eyebrow">Key values</p>
              <dl className="mt-2 space-y-3 text-sm">
                {c.specifications.map((s, i) => (
                  <div key={i}>
                    <dt className="text-graphite">{s.label}</dt>
                    <dd className="font-medium">{s.value}</dd>
                    <SpecVerificationTag value={s.verification} source={s.source} />
                  </div>
                ))}
              </dl>
            </div>
          )}
          {m.problems.length > 0 && (
            <div className="card p-4">
              <p className="eyebrow">Fixes these problems</p>
              <ul className="mt-2 space-y-1 text-sm">{m.problems.map((p) => <li key={p.slug}><Link to={`/problems/${p.slug}`}>{p.title}</Link></li>)}</ul>
            </div>
          )}
          {c.references.length > 0 && (
            <div className="card p-4">
              <p className="eyebrow flex items-center gap-1"><BookOpenCheck size={14} aria-hidden="true" /> Sources</p>
              <ul className="mt-2 space-y-3 text-sm">
                {c.references.map((r, i) => (
                  <li key={i}>
                    {r.url ? <a href={r.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1">{r.title}<ExternalLink size={12} aria-hidden="true" /></a> : <span>{r.title}</span>}
                    <span className="block text-xs text-graphite">{r.publisher}{r.accessed ? ` · accessed ${r.accessed}` : ""}</span>
                    {r.note && <span className="block text-xs text-graphite">{r.note}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="card p-4 text-sm">
            <p className="font-medium">Spotted a mistake?</p>
            <p className="mt-1 text-graphite">Corrections are reviewed by moderators before they change the manual.</p>
            <Link to={`/contribute/new?kind=correction&manual=${m.slug}`} className="btn-secondary mt-3 w-full">Suggest a correction</Link>
          </div>
        </aside>
      </div>

      {related.data && related.data.length > 0 && (
        <section className="mt-16" aria-labelledby="rel-h">
          <SectionHeader id="rel-h" title="Related manuals" />
          <ManualGrid manuals={related.data} compact />
        </section>
      )}
    </div>
  );
}
