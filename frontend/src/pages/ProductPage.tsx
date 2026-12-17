import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { SpecVerificationTag } from "@/components/Badges";
import { ManualGrid } from "@/components/ManualCard";
import { Empty, ErrorState, Loading, SectionHeader } from "@/components/States";
import { api } from "@/lib/api";
import { useDocumentTitle } from "@/lib/hooks";
import type { ProductDetail } from "@/lib/types";
import { AssetView } from "@/viewer/AssetView";

export default function ProductPage() {
  const { product } = useParams();
  const q = useQuery({ queryKey: ["product", product], queryFn: () => api.get<ProductDetail>(`/products/${product}`) });
  const [selected, setSelected] = useState<string | null>(null);
  useDocumentTitle(q.data?.name);
  if (q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState error={q.error} retry={() => q.refetch()} />;
  const p = q.data;
  const names = Object.fromEntries(p.components.map((c) => [c.id, c.name]));
  const sel = p.components.find((c) => c.id === selected);

  return (
    <div className="page py-10">
      <nav aria-label="Breadcrumb" className="text-sm text-graphite">
        <Link to="/explore">Explore</Link>
        {p.category && <> / <Link to={`/c/${p.category.slug}`}>{p.category.name}</Link></>}
      </nav>
      <header className="mt-3 max-w-prose">
        <p className="eyebrow">{p.manufacturer?.name}{p.family ? ` · ${p.family}` : ""}</p>
        <h1 className="mt-1 font-serif text-3xl md:text-5xl">{p.name}</h1>
        {p.model_number && <p className="mt-1 font-mono text-sm text-graphite">Model {p.model_number}</p>}
        {p.overview && <p className="mt-4 text-lg text-graphite">{p.overview}</p>}
        {p.aliases.length > 0 && <p className="mt-2 text-xs text-graphite">Also known as: {p.aliases.join(", ")}</p>}
      </header>

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <section aria-labelledby="explore-h" className="min-w-0">
          <SectionHeader id="explore-h" title="Component explorer" />
          {p.diagram ? (
            <>
              <AssetView asset={p.diagram} selectedComponent={selected} onSelectComponent={(c) => setSelected(c === selected ? null : c)} componentNames={names} autoplay={false} />
              <p className="mt-2 text-sm text-graphite">Select a part in the diagram or the list to see what it does.</p>
            </>
          ) : (
            <p className="text-sm text-graphite">No diagram for this product yet. Pick a part from the list.</p>
          )}
          {p.components.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2" aria-label="Components">
              {p.components.map((c) => (
                <li key={c.id}>
                  <button className={`chip ${selected === c.id ? "!border-signal !bg-signal-soft" : ""}`} aria-pressed={selected === c.id} onClick={() => setSelected(selected === c.id ? null : c.id)}>{c.name}</button>
                </li>
              ))}
            </ul>
          )}
          {sel && (
            <div className="mt-4 rounded border border-graphite-line bg-surface p-4" aria-live="polite">
              <p className="font-medium">{sel.name}</p>
              {sel.description && <p className="mt-1 text-sm text-graphite">{sel.description}</p>}
            </div>
          )}
        </section>

        <section aria-labelledby="spec-h" className="min-w-0">
          <SectionHeader id="spec-h" title="Specifications" />
          {p.specifications.length ? (
            <dl className="divide-y divide-graphite-line rounded border border-graphite-line bg-surface">
              {p.specifications.map((s, i) => (
                <div key={i} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] gap-3 p-3 text-sm">
                  <dt className="text-graphite">{s.label}</dt>
                  <dd>
                    <span className="font-medium">{s.value}</span>
                    <span className="mt-1 block"><SpecVerificationTag value={s.verification} source={s.source} /></span>
                  </dd>
                </div>
              ))}
            </dl>
          ) : <p className="text-sm text-graphite">No specifications recorded.</p>}
          {p.manufacturer?.website && (
            <a href={p.manufacturer.website} target="_blank" rel="noreferrer noopener" className="mt-3 inline-flex items-center gap-1 text-sm">
              {p.manufacturer.name} website <ExternalLink size={12} aria-hidden="true" />
            </a>
          )}
        </section>
      </div>

      <section className="mt-14" aria-labelledby="man-h">
        <SectionHeader id="man-h" title="Repair and maintenance manuals" />
        {p.manuals.length ? <ManualGrid manuals={p.manuals} /> : (
          <Empty title="No manuals for this product yet">
            <Link to={`/contribute/new?kind=guide&product=${p.slug}`}>Suggest a guide</Link>
          </Empty>
        )}
      </section>

      {(p.problems.length > 0 || p.flows.length > 0) && (
        <section className="mt-14 grid gap-6 md:grid-cols-2">
          {p.problems.length > 0 && (
            <div>
              <SectionHeader title="Known problems" />
              <ul className="space-y-3">
                {p.problems.map((pr) => (
                  <li key={pr.slug}>
                    <Link to={`/problems/${pr.slug}`} className="font-medium">{pr.title}</Link>
                    {pr.error_codes.length > 0 && <span className="ml-2 font-mono text-xs text-graphite">{pr.error_codes.join(", ")}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {p.flows.length > 0 && (
            <div>
              <SectionHeader title="Troubleshooting" />
              <ul className="space-y-3">{p.flows.map((f) => <li key={f.slug}><Link to={`/troubleshoot/${f.slug}`} className="font-medium">{f.title}</Link><p className="text-sm text-graphite">{f.summary}</p></li>)}</ul>
            </div>
          )}
        </section>
      )}

      {p.related.length > 0 && (
        <section className="mt-14">
          <SectionHeader title="Related products" />
          <ul className="flex flex-wrap gap-2">{p.related.map((r) => <li key={r.slug}><Link className="chip" to={`/p/${r.slug}`}>{r.name}</Link></li>)}</ul>
        </section>
      )}
      <p className="mt-12 text-sm text-graphite">
        Have a spec or detail we're missing? <Link to={`/contribute/new?kind=product_info&product=${p.slug}`}>Send product information</Link>
      </p>
    </div>
  );
}
