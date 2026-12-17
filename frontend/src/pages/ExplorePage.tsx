import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { SlidersHorizontal, X } from "lucide-react";
import { ManualGrid } from "@/components/ManualCard";
import { Empty, ErrorState, Loading } from "@/components/States";
import { api, qs } from "@/lib/api";
import { difficultyLabel, kindLabel, plural, verificationLabel } from "@/lib/format";
import { useDocumentTitle } from "@/lib/hooks";
import type { Category, Manufacturer, ManualCard, Page, Tool } from "@/lib/types";

const multi = ["difficulty", "kind", "verification"] as const;

export function ManualBrowser({ fixed = {}, title }: { fixed?: Record<string, string>; title?: string }) {
  const [sp, setSp] = useSearchParams();
  const cats = useQuery({ queryKey: ["categories"], queryFn: () => api.get<Category[]>("/categories") });
  const makers = useQuery({ queryKey: ["manufacturers"], queryFn: () => api.get<Manufacturer[]>("/manufacturers") });
  const tools = useQuery({ queryKey: ["tools"], queryFn: () => api.get<Tool[]>("/tools") });
  const params = useMemo(() => {
    const p: Record<string, string | string[]> = { sort: sp.get("sort") ?? "popular", page: sp.get("page") ?? "1" };
    for (const k of ["category", "manufacturer", "tool"]) if (sp.get(k)) p[k] = sp.get(k)!;
    for (const k of multi) if (sp.getAll(k).length) p[k] = sp.getAll(k);
    return { ...p, ...fixed };
  }, [sp, fixed]);
  const q = useQuery({
    queryKey: ["manuals", params],
    queryFn: () => api.get<Page<ManualCard>>(`/manuals${qs({ ...params, page_size: 18 })}`),
    placeholderData: keepPreviousData,
  });

  const set = (k: string, v: string | null) => {
    const n = new URLSearchParams(sp);
    if (v) n.set(k, v); else n.delete(k);
    n.delete("page");
    setSp(n, { replace: true });
  };
  const toggle = (k: string, v: string) => {
    const n = new URLSearchParams(sp);
    const cur = n.getAll(k);
    n.delete(k);
    (cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]).forEach((x) => n.append(k, x));
    n.delete("page");
    setSp(n, { replace: true });
  };
  const activeCount = [...sp.keys()].filter((k) => k !== "sort" && k !== "page").length;
  const page = Number(params.page);
  const pages = q.data ? Math.max(1, Math.ceil(q.data.total / q.data.page_size)) : 1;

  const Check = ({ k, v, label }: { k: string; v: string; label: string }) => (
    <label className="flex cursor-pointer items-center gap-2 py-1 text-sm">
      <input type="checkbox" className="h-4 w-4" checked={sp.getAll(k).includes(v)} onChange={() => toggle(k, v)} />
      {label}
    </label>
  );

  return (
    <div className="grid gap-8 lg:grid-cols-[240px_minmax(0,1fr)]">
      <aside aria-label="Filters" className="space-y-6">
        <div className="flex items-center justify-between">
          <p className="flex items-center gap-2 font-medium"><SlidersHorizontal size={16} aria-hidden="true" /> Filters</p>
          {activeCount > 0 && (
            <button className="inline-flex items-center gap-1 text-sm text-signal" onClick={() => setSp(new URLSearchParams(sp.get("sort") ? { sort: sp.get("sort")! } : {}), { replace: true })}>
              <X size={14} aria-hidden="true" /> Clear
            </button>
          )}
        </div>
        {!fixed.category && (
          <div>
            <label htmlFor="f-cat" className="label">Category</label>
            <select id="f-cat" className="input" value={sp.get("category") ?? ""} onChange={(e) => set("category", e.target.value || null)}>
              <option value="">All categories</option>
              {cats.data?.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
            </select>
          </div>
        )}
        <div>
          <label htmlFor="f-maker" className="label">Manufacturer</label>
          <select id="f-maker" className="input" value={sp.get("manufacturer") ?? ""} onChange={(e) => set("manufacturer", e.target.value || null)}>
            <option value="">Any manufacturer</option>
            {makers.data?.map((m) => <option key={m.slug} value={m.slug}>{m.name}</option>)}
          </select>
        </div>
        <fieldset>
          <legend className="label">Difficulty</legend>
          {Object.entries(difficultyLabel).map(([v, l]) => <Check key={v} k="difficulty" v={v} label={l} />)}
        </fieldset>
        <fieldset>
          <legend className="label">Type</legend>
          {Object.entries(kindLabel).map(([v, l]) => <Check key={v} k="kind" v={v} label={l} />)}
        </fieldset>
        <fieldset>
          <legend className="label">Review status</legend>
          {Object.entries(verificationLabel).map(([v, l]) => <Check key={v} k="verification" v={v} label={l} />)}
        </fieldset>
        <div>
          <label htmlFor="f-tool" className="label">Uses tool</label>
          <select id="f-tool" className="input" value={sp.get("tool") ?? ""} onChange={(e) => set("tool", e.target.value || null)}>
            <option value="">Any tools</option>
            {tools.data?.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}
          </select>
        </div>
      </aside>

      <section aria-labelledby="res-h" className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 id="res-h" className="font-serif text-xl">
            {title ?? "Manuals"} {q.data && <span className="text-base text-graphite">· {plural(q.data.total, "result")}</span>}
          </h2>
          <label className="flex items-center gap-2 text-sm">
            Sort
            <select className="input !w-auto" value={params.sort as string} onChange={(e) => set("sort", e.target.value)}>
              <option value="popular">Most viewed</option>
              <option value="recent">Recently updated</option>
              <option value="quickest">Quickest first</option>
              <option value="title">A to Z</option>
            </select>
          </label>
        </div>
        {q.isLoading && <Loading />}
        {q.error && <ErrorState error={q.error} retry={() => q.refetch()} />}
        {q.data && q.data.items.length === 0 && <Empty title="No manuals match these filters">Try removing a filter.</Empty>}
        {q.data && q.data.items.length > 0 && (
          <div aria-busy={q.isFetching}>
            <ManualGrid manuals={q.data.items} />
            {pages > 1 && (
              <nav aria-label="Pages" className="mt-8 flex items-center justify-center gap-3">
                <button className="btn-secondary" disabled={page <= 1} onClick={() => { const n = new URLSearchParams(sp); n.set("page", String(page - 1)); setSp(n); }}>Previous</button>
                <span className="text-sm text-graphite">Page {page} of {pages}</span>
                <button className="btn-secondary" disabled={page >= pages} onClick={() => { const n = new URLSearchParams(sp); n.set("page", String(page + 1)); setSp(n); }}>Next</button>
              </nav>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

export default function ExplorePage() {
  useDocumentTitle("Explore manuals");
  return (
    <div className="page py-10">
      <h1 className="font-serif text-3xl md:text-4xl">Explore repair manuals</h1>
      <p className="mt-2 max-w-prose text-graphite">Filter by category, maker, difficulty, type, review status or the tools you have.</p>
      <div className="mt-8"><ManualBrowser /></div>
    </div>
  );
}
