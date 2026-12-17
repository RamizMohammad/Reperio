import { useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, GitBranch, Info, RotateCcw, ShieldAlert } from "lucide-react";
import { ManualCard } from "@/components/ManualCard";
import { Empty, ErrorState, Loading } from "@/components/States";
import { api } from "@/lib/api";
import { useDocumentTitle } from "@/lib/hooks";
import type { FlowDetail, FlowSummary } from "@/lib/types";

export function TroubleshootIndex() {
  const q = useQuery({ queryKey: ["flows"], queryFn: () => api.get<FlowSummary[]>("/troubleshooting") });
  useDocumentTitle("Troubleshooting");
  return (
    <div className="page py-10">
      <h1 className="font-serif text-3xl md:text-4xl">Troubleshooting</h1>
      <p className="mt-2 max-w-prose text-graphite">
        Answer a few questions about what you can see and hear. Each guide narrows down possible causes and points you to the right manual. It cannot be certain from questions alone, so it says how sure it is.
      </p>
      {q.isLoading && <Loading />}
      {q.error && <ErrorState error={q.error} retry={() => q.refetch()} />}
      {q.data && q.data.length === 0 && <Empty title="No troubleshooting guides yet" />}
      {q.data && (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {q.data.map((f) => (
            <li key={f.slug}>
              <Link to={`/troubleshoot/${f.slug}`} className="flex h-full gap-3 rounded border border-graphite-line bg-surface p-5 no-underline hover:border-ink">
                <GitBranch size={22} className="mt-0.5 shrink-0 text-signal" aria-hidden="true" />
                <span>
                  <span className="block font-serif text-lg">{f.title}</span>
                  <span className="mt-1 block text-sm text-graphite">{f.summary}</span>
                  {f.product && <span className="mt-2 block font-mono text-xs text-graphite">{f.product.name}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Branching diagnostic run. The path is kept in the URL (?path=a,b,c) so a diagnosis can be shared or resumed. */
export function TroubleshootRun() {
  const { flow } = useParams();
  const [sp, setSp] = useSearchParams();
  const q = useQuery({ queryKey: ["flow", flow], queryFn: () => api.get<FlowDetail>(`/troubleshooting/${flow}`) });
  const [answers, setAnswers] = useState<string[]>([]);
  useDocumentTitle(q.data?.title);
  const path = useMemo(() => {
    const p = (sp.get("path") ?? "").split(",").filter(Boolean);
    return q.data ? p.filter((id) => id in q.data!.spec.nodes) : p;
  }, [sp, q.data]);

  if (q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState error={q.error} retry={() => q.refetch()} />;
  const f = q.data;
  const trail = path.length ? path : [f.spec.start];
  const nodeId = trail[trail.length - 1];
  const node = f.spec.nodes[nodeId];
  const go = (next: string, label: string) => {
    setAnswers([...answers.slice(0, trail.length - 1), label]);
    setSp({ path: [...trail, next].join(",") });
  };
  const back = () => {
    setAnswers(answers.slice(0, trail.length - 2));
    setSp(trail.length > 2 ? { path: trail.slice(0, -1).join(",") } : {});
  };
  const restart = () => { setAnswers([]); setSp({}); };

  return (
    <div className="page max-w-3xl py-10">
      <Link to="/troubleshoot" className="text-sm">All troubleshooting guides</Link>
      <h1 className="mt-2 font-serif text-3xl">{f.title}</h1>
      {f.spec.disclaimer && (
        <p className="mt-3 flex gap-2 rounded border border-graphite-line bg-surface p-3 text-sm text-graphite">
          <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" /> {f.spec.disclaimer}
        </p>
      )}

      {trail.length > 1 && (
        <ol className="mt-6 space-y-1 text-sm text-graphite" aria-label="Your answers so far">
          {trail.slice(0, -1).map((id, i) => (
            <li key={id + i}>
              {f.spec.nodes[id]?.text}{answers[i] ? <> — <span className="text-ink">{answers[i]}</span></> : null}
            </li>
          ))}
        </ol>
      )}

      <section className="mt-6 rounded border border-graphite-line bg-surface p-6" aria-live="polite">
        {!node ? (
          <p>This guide has a broken link. <button className="text-signal underline" onClick={restart}>Start again</button></p>
        ) : node.type === "question" ? (
          <>
            <p className="eyebrow">Question {trail.length}</p>
            <h2 className="mt-2 font-serif text-2xl">{node.text}</h2>
            {node.help && <p className="mt-2 text-sm text-graphite">{node.help}</p>}
            <div className="mt-5 grid gap-2">
              {node.answers.map((a) => (
                <button key={a.next + a.label} className="btn-secondary !justify-start text-left" onClick={() => go(a.next, a.label)}>{a.label}</button>
              ))}
            </div>
          </>
        ) : (
          <>
            <p className="eyebrow">{node.likelihood === "likely" ? "Likely cause" : "Possible cause"}</p>
            <h2 className="mt-2 font-serif text-2xl">{node.title}</h2>
            <p className="mt-3 leading-relaxed">{node.explanation}</p>
            {node.professional && (
              <p className="mt-4 flex gap-2 rounded border border-danger/40 bg-danger-soft p-3 text-sm">
                <ShieldAlert size={18} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />
                This needs a qualified technician. Don't open the item further yourself.
              </p>
            )}
            {node.next_steps.length > 0 && (
              <div className="mt-5"><p className="eyebrow">What to do next</p><ol className="mt-2 list-decimal space-y-1 pl-5">{node.next_steps.map((s, i) => <li key={i}>{s}</li>)}</ol></div>
            )}
            {node.manuals.length > 0 && (
              <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                {node.manuals.map((s) => f.manuals[s] && <li key={s}><ManualCard manual={f.manuals[s]} compact /></li>)}
              </ul>
            )}
          </>
        )}
      </section>

      <div className="mt-4 flex gap-3">
        {trail.length > 1 && <button className="btn-secondary" onClick={back}><ArrowLeft size={16} aria-hidden="true" /> Back</button>}
        {trail.length > 1 && <button className="btn-secondary" onClick={restart}><RotateCcw size={16} aria-hidden="true" /> Start again</button>}
      </div>
    </div>
  );
}
