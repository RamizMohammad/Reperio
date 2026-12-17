import { useEffect } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, List } from "lucide-react";
import { ErrorState, Loading } from "@/components/States";
import { useDocumentTitle, useReducedMotion } from "@/lib/hooks";
import { useManualProgress } from "@/lib/progress";
import { StepView } from "@/manual/StepView";
import { useManual } from "@/manual/useManual";

export default function StepPage() {
  const { manual: slug, n } = useParams();
  const q = useManual(slug);
  const m = q.data;
  const progress = useManualProgress(m);
  const nav = useNavigate();
  const reduced = useReducedMotion();
  const total = m?.content.steps.length ?? 0;
  const idx = Math.max(1, Math.min(Number(n) || 1, total || 1));
  const step = m?.content.steps[idx - 1];
  useDocumentTitle(m && step ? `Step ${idx}: ${step.title}` : undefined);

  useEffect(() => {
    if (m && progress.ready && progress.allGatesOk()) progress.setCurrent(idx);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m, idx, progress.ready]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable], [role=application]")) return;
      if (e.key === "ArrowRight" && idx < total) nav(`/m/${slug}/step/${idx + 1}`);
      if (e.key === "ArrowLeft" && idx > 1) nav(`/m/${slug}/step/${idx - 1}`);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [idx, total, slug, nav]);

  if (q.isLoading || !progress.ready) return <div className="page py-16"><Loading label="Loading step" /></div>;
  if (q.error || !m || !step) return <div className="page py-16"><ErrorState error={q.error} retry={() => q.refetch()} /></div>;
  if (!progress.allGatesOk()) return <Navigate to={`/m/${m.slug}#gates-h`} replace />;
  if (String(idx) !== n) return <Navigate to={`/m/${m.slug}/step/${idx}`} replace />;

  const done = progress.isDone(idx);
  const completedCount = progress.state?.completed.length ?? 0;
  const markAndNext = async () => {
    if (!done) await progress.setStepDone(idx, true);
    nav(idx < total ? `/m/${m.slug}/step/${idx + 1}` : `/m/${m.slug}/complete`);
  };

  return (
    <div className="pb-28">
      <div className="border-b border-graphite-line bg-surface">
        <div className="page flex flex-wrap items-center gap-3 py-3">
          <Link to={`/m/${m.slug}`} className="inline-flex items-center gap-1 text-sm"><List size={16} aria-hidden="true" /> {m.title}</Link>
          <div className="ml-auto flex items-center gap-2 text-sm text-graphite">
            <span>{completedCount}/{total} done</span>
            <div className="h-1.5 w-32 overflow-hidden rounded-full bg-graphite-line" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={completedCount} aria-label="Steps completed">
              <div className="h-full bg-verified transition-all" style={{ width: `${(completedCount / total) * 100}%` }} />
            </div>
          </div>
        </div>
        <nav aria-label="Steps" className="page flex gap-1 overflow-x-auto pb-3">
          {m.content.steps.map((s, i) => (
            <Link
              key={i}
              to={`/m/${m.slug}/step/${i + 1}`}
              title={s.title}
              aria-current={i + 1 === idx ? "step" : undefined}
              className={`flex h-8 min-w-8 items-center justify-center rounded px-2 font-mono text-xs no-underline ${
                i + 1 === idx ? "bg-ink text-white" : progress.isDone(i + 1) ? "bg-verified-soft text-verified" : "bg-paper text-graphite"
              }`}
            >
              {progress.isDone(i + 1) && i + 1 !== idx ? <Check size={14} aria-label={`Step ${i + 1}, done`} /> : i + 1}
            </Link>
          ))}
        </nav>
      </div>

      <div className="page py-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={idx}
            initial={reduced ? false : { opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduced ? undefined : { opacity: 0, x: -12 }}
            transition={{ duration: 0.2 }}
          >
            <StepView manual={m} step={step} index={idx - 1} />
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-graphite-line bg-surface/95 backdrop-blur">
        <div className="page flex items-center gap-3 py-3">
          <button className="btn-secondary" disabled={idx <= 1} onClick={() => nav(`/m/${m.slug}/step/${idx - 1}`)}>
            <ArrowLeft size={16} aria-hidden="true" /> <span className="hidden sm:inline">Previous</span>
          </button>
          <label className="ml-auto flex cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4" checked={done} onChange={(e) => progress.setStepDone(idx, e.target.checked)} />
            Step done
          </label>
          <button className="btn-primary" onClick={markAndNext}>
            {idx < total ? (<>Done, next step <ArrowRight size={16} aria-hidden="true" /></>) : (<>Finish and check <Check size={16} aria-hidden="true" /></>)}
          </button>
        </div>
      </div>
    </div>
  );
}
