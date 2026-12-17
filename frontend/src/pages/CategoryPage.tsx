import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Icon } from "@/components/Icon";
import { ErrorState, Loading, SectionHeader } from "@/components/States";
import { api } from "@/lib/api";
import { plural } from "@/lib/format";
import { useDocumentTitle } from "@/lib/hooks";
import type { CategoryDetail } from "@/lib/types";
import { ManualBrowser } from "./ExplorePage";

export default function CategoryPage() {
  const { category } = useParams();
  const q = useQuery({ queryKey: ["category", category], queryFn: () => api.get<CategoryDetail>(`/categories/${category}`) });
  const fixed = useMemo(() => ({ category: category ?? "" }), [category]);
  useDocumentTitle(q.data?.category.name);
  if (q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState error={q.error} retry={() => q.refetch()} />;
  const d = q.data;
  return (
    <div className="page py-10">
      <nav aria-label="Breadcrumb" className="text-sm text-graphite">
        <Link to="/explore">Explore</Link>
        {d.parent && <> / <Link to={`/c/${d.parent.slug}`}>{d.parent.name}</Link></>}
      </nav>
      <header className="mt-3 flex items-start gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded bg-blueprint"><Icon name={d.category.icon} size={24} /></span>
        <div className="max-w-prose">
          <h1 className="font-serif text-3xl md:text-4xl">{d.category.name}</h1>
          <p className="mt-2 text-graphite">{d.category.intro || d.category.description}</p>
        </div>
      </header>

      {d.children.length > 0 && (
        <ul className="mt-6 flex flex-wrap gap-2">
          {d.children.map((c) => <li key={c.slug}><Link className="chip" to={`/c/${c.slug}`}>{c.name}</Link></li>)}
        </ul>
      )}

      {d.products.length > 0 && (
        <section className="mt-10" aria-labelledby="prod-h">
          <SectionHeader id="prod-h" title="Products" />
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {d.products.map((p) => (
              <li key={p.slug}>
                <Link to={`/p/${p.slug}`} className="block h-full rounded border border-graphite-line bg-surface p-4 no-underline hover:border-ink">
                  <span className="block font-medium">{p.name}</span>
                  <span className="mt-1 block font-mono text-xs text-graphite">{[p.manufacturer?.name, p.model_number].filter(Boolean).join(" · ")}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(d.problems.length > 0 || d.flows.length > 0) && (
        <section className="mt-10 grid gap-6 md:grid-cols-2" aria-label="Problems and troubleshooting">
          {d.problems.length > 0 && (
            <div>
              <SectionHeader title="Common problems" />
              <ul className="space-y-2">{d.problems.map((p) => <li key={p.slug}><Link to={`/problems/${p.slug}`}>{p.title}</Link></li>)}</ul>
            </div>
          )}
          {d.flows.length > 0 && (
            <div>
              <SectionHeader title="Troubleshooting guides" />
              <ul className="space-y-2">{d.flows.map((f) => <li key={f.slug}><Link to={`/troubleshoot/${f.slug}`}>{f.title}</Link></li>)}</ul>
            </div>
          )}
        </section>
      )}

      <div className="mt-12">
        <ManualBrowser fixed={fixed} title={`${d.category.name} manuals`} />
      </div>
      <p className="sr-only">{plural(d.category.manual_count, "manual")}</p>
    </div>
  );
}
