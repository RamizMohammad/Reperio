import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { GitBranch } from "lucide-react";
import { ManualGrid } from "@/components/ManualCard";
import { Empty, ErrorState, Loading, SectionHeader } from "@/components/States";
import { api } from "@/lib/api";
import { useDocumentTitle } from "@/lib/hooks";
import type { ProblemDetail } from "@/lib/types";

export default function ProblemPage() {
  const { slug } = useParams();
  const q = useQuery({ queryKey: ["problem", slug], queryFn: () => api.get<ProblemDetail>(`/problems/${slug}`) });
  useDocumentTitle(q.data?.problem.title);
  if (q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState error={q.error} retry={() => q.refetch()} />;
  const { problem: p, manuals, flows } = q.data;
  return (
    <div className="page py-10">
      {p.category && <Link to={`/c/${p.category.slug}`} className="text-sm">{p.category.name}</Link>}
      <h1 className="mt-2 font-serif text-3xl md:text-4xl">{p.title}</h1>
      <p className="mt-3 max-w-prose text-lg text-graphite">{p.description}</p>
      <div className="mt-6 grid max-w-3xl gap-6 sm:grid-cols-2">
        {p.symptoms.length > 0 && (
          <div><p className="eyebrow">Symptoms</p><ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{p.symptoms.map((s, i) => <li key={i}>{s}</li>)}</ul></div>
        )}
        {p.error_codes.length > 0 && (
          <div><p className="eyebrow">Error codes</p><ul className="mt-2 flex flex-wrap gap-2">{p.error_codes.map((e) => <li key={e} className="chip font-mono">{e}</li>)}</ul></div>
        )}
      </div>
      {flows.length > 0 && (
        <section className="mt-10">
          <SectionHeader title="Not sure of the cause? Work through it" />
          <ul className="grid gap-3 sm:grid-cols-2">
            {flows.map((f) => (
              <li key={f.slug}>
                <Link to={`/troubleshoot/${f.slug}`} className="flex gap-3 rounded border border-signal/30 bg-signal-soft/40 p-4 no-underline hover:border-signal">
                  <GitBranch size={20} className="mt-0.5 shrink-0 text-signal" aria-hidden="true" />
                  <span><span className="block font-medium">{f.title}</span><span className="text-sm text-graphite">{f.summary}</span></span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="mt-10">
        <SectionHeader title="Manuals that address this" />
        {manuals.length ? <ManualGrid manuals={manuals} /> : <Empty title="No manuals yet"><Link to="/contribute/new?kind=guide">Suggest one</Link></Empty>}
      </section>
    </div>
  );
}
