import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CheckCircle2, PartyPopper } from "lucide-react";
import { ErrorState, Loading, SectionHeader } from "@/components/States";
import { useAuth } from "@/lib/auth";
import { useDocumentTitle } from "@/lib/hooks";
import { useManualProgress } from "@/lib/progress";
import { useManual } from "@/manual/useManual";

function Checklist({ id, title, items, checked, toggle }: { id: string; title: string; items: string[]; checked: Set<string>; toggle: (k: string) => void }) {
  if (!items.length) return null;
  return (
    <section aria-labelledby={`${id}-h`}>
      <SectionHeader id={`${id}-h`} title={title} />
      <ul className="space-y-2">
        {items.map((t, i) => {
          const k = `${id}-${i}`;
          return (
            <li key={k}>
              <label className="flex cursor-pointer gap-3 rounded border border-graphite-line bg-surface p-3">
                <input type="checkbox" className="mt-1 h-4 w-4" checked={checked.has(k)} onChange={() => toggle(k)} />
                <span>{t}</span>
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default function CompletePage() {
  const { manual: slug } = useParams();
  const q = useManual(slug);
  const m = q.data;
  const progress = useManualProgress(m);
  const { user } = useAuth();
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [finished, setFinished] = useState(false);
  useDocumentTitle(m ? `Check your work: ${m.title}` : undefined);
  if (q.isLoading) return <div className="page py-16"><Loading /></div>;
  if (q.error || !m) return <div className="page py-16"><ErrorState error={q.error} /></div>;

  const c = m.content.completion;
  const required = [...c.final_checks.map((_, i) => `final-${i}`), ...c.verification_tests.map((_, i) => `verify-${i}`)];
  const allChecked = required.every((k) => checked.has(k));
  const toggle = (k: string) => {
    const n = new Set(checked);
    n.has(k) ? n.delete(k) : n.add(k);
    setChecked(n);
  };
  const remaining = m.content.steps.length - (progress.state?.completed.length ?? 0);

  return (
    <div className="page max-w-3xl py-10">
      <Link to={`/m/${m.slug}`} className="text-sm">← {m.title}</Link>
      <h1 className="mt-3 font-serif text-3xl md:text-4xl">Check your work</h1>
      <p className="mt-2 text-graphite">Go through these checks before you put the item back into normal use.</p>
      {remaining > 0 && (
        <p className="mt-4 rounded border border-caution/40 bg-caution-soft p-3 text-sm">
          {remaining} step{remaining === 1 ? " is" : "s are"} not marked done. <Link to={`/m/${m.slug}/step/${progress.state?.current ?? 1}`}>Go back to the steps</Link>
        </p>
      )}

      <div className="mt-8 space-y-10">
        <Checklist id="final" title="Final checks" items={c.final_checks} checked={checked} toggle={toggle} />
        {c.testing_procedure.length > 0 && (
          <section aria-labelledby="test-h">
            <SectionHeader id="test-h" title="Testing procedure" />
            <ol className="list-decimal space-y-2 pl-5">{c.testing_procedure.map((t, i) => <li key={i}>{t}</li>)}</ol>
          </section>
        )}
        <Checklist id="verify" title="Verification" items={c.verification_tests} checked={checked} toggle={toggle} />
        {c.expected_condition && (
          <div className="flex gap-3 rounded border border-verified/30 bg-verified-soft/60 p-4">
            <CheckCircle2 className="mt-0.5 shrink-0 text-verified" size={20} aria-hidden="true" />
            <p><span className="font-semibold">Expected condition: </span>{c.expected_condition}</p>
          </div>
        )}
        {c.post_repair_issues.length > 0 && (
          <section aria-labelledby="issues-h">
            <SectionHeader id="issues-h" title="If something is still wrong" />
            <ul className="list-disc space-y-2 pl-5">{c.post_repair_issues.map((t, i) => <li key={i}>{t}</li>)}</ul>
          </section>
        )}
        {c.maintenance.length > 0 && (
          <section aria-labelledby="maint-h">
            <SectionHeader id="maint-h" title="Keep it working" />
            <ul className="list-disc space-y-2 pl-5">{c.maintenance.map((t, i) => <li key={i}>{t}</li>)}</ul>
          </section>
        )}
      </div>

      <div className="mt-10 rounded border border-graphite-line bg-surface p-5">
        {finished || progress.state?.status === "completed" ? (
          <div className="flex items-start gap-3">
            <PartyPopper className="shrink-0 text-verified" aria-hidden="true" />
            <div>
              <p className="font-medium">Repair marked complete.</p>
              <p className="mt-1 text-sm text-graphite">{user ? "It's in your dashboard under completed repairs." : "Sign in next time to keep a history of your repairs."}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link to={`/contribute/new?kind=experience&manual=${m.slug}`} className="btn-secondary">Share how it went</Link>
                {user && <Link to="/dashboard/completed" className="btn-secondary">Open dashboard</Link>}
              </div>
            </div>
          </div>
        ) : (
          <>
            <p className="text-sm text-graphite">{allChecked ? "All checks ticked." : "Tick every final check and verification test to finish."}</p>
            <button className="btn-primary mt-3" disabled={!allChecked} onClick={async () => { await progress.complete(); setFinished(true); }}>
              Mark repair complete
            </button>
          </>
        )}
      </div>
    </div>
  );
}
