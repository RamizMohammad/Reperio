import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { SearchBox } from "@/components/SearchBox";
import { Empty, ErrorState, Loading } from "@/components/States";
import { api, qs } from "@/lib/api";
import { groupLabel, plural } from "@/lib/format";
import { useDocumentTitle } from "@/lib/hooks";
import type { SearchOut } from "@/lib/types";

export default function SearchPage() {
  const [sp, setSp] = useSearchParams();
  const term = sp.get("q") ?? "";
  const kinds = sp.getAll("kind");
  const q = useQuery({ queryKey: ["search", term, kinds], queryFn: () => api.get<SearchOut>(`/search${qs({ q: term, kind: kinds })}`), enabled: term.trim().length > 0 });
  useDocumentTitle(term ? `Search: ${term}` : "Search");
  const groups = q.data ? Object.entries(q.data.groups) : [];

  return (
    <div className="page py-10">
      <h1 className="sr-only">Search</h1>
      <div className="max-w-2xl"><SearchBox key={term} initial={term} size="lg" /></div>
      {!term && <p className="mt-6 text-graphite">Search by product name, model number, error code, symptom, part or type of repair.</p>}
      {q.isLoading && <Loading label="Searching" />}
      {q.error && <ErrorState error={q.error} retry={() => q.refetch()} />}
      {q.data && (
        <>
          <p className="mt-6 text-sm text-graphite">
            {plural(q.data.total, "result")} for <span className="font-medium text-ink">“{q.data.query}”</span>
            {q.data.corrected && <> · showing results for <span className="font-medium text-ink">“{q.data.corrected}”</span></>}
          </p>
          {kinds.length > 0 && (
            <button className="mt-2 text-sm text-signal" onClick={() => setSp({ q: term })}>Show all result types</button>
          )}
          {q.data.total === 0 ? (
            <div className="mt-6">
              <Empty title="Nothing matched">
                Try a model number, an error code like E18, or describe what you see. <Link to="/contribute/new?kind=guide">Request a manual</Link>
              </Empty>
            </div>
          ) : (
            <div className="mt-6 grid gap-10 lg:grid-cols-[200px_minmax(0,1fr)]">
              <nav aria-label="Result types" className="hidden lg:block">
                <ul className="sticky top-24 space-y-1 text-sm">
                  {groups.map(([k, hits]) => (
                    <li key={k}><button className="w-full rounded px-2 py-1 text-left hover:bg-surface" onClick={() => setSp({ q: term, kind: k })}>{groupLabel[k] ?? k} <span className="text-graphite">({hits.length})</span></button></li>
                  ))}
                </ul>
              </nav>
              <div className="space-y-10">
                {groups.map(([k, hits]) => (
                  <section key={k} aria-labelledby={`g-${k}`}>
                    <h2 id={`g-${k}`} className="eyebrow">{groupLabel[k] ?? k}</h2>
                    <ul className="mt-3 divide-y divide-graphite-line rounded border border-graphite-line bg-surface">
                      {hits.map((h) => (
                        <li key={h.url + h.title}>
                          <Link to={h.url} className="block p-4 no-underline hover:bg-paper">
                            <span className="block font-medium text-ink">{h.title}</span>
                            {h.subtitle && <span className="block text-sm text-graphite">{h.subtitle}</span>}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
