import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Empty, Loading } from "@/components/States";
import { api, validationLines } from "@/lib/api";
import type { Category, FlowNode, FlowSpec, FlowSummary, ManualCard, Problem, ProductSummary } from "@/lib/types";
import { Checks, Errors, Repeater, Select, StringList, Text, slugify } from "./fields";

interface AdminFlow { slug: string; title: string; summary: string; status: "draft" | "published" | "archived"; spec: FlowSpec; problem_slug: string | null; product_slug: string | null; category_slug: string | null }
type NodeRow = FlowNode & { id: string };

const newQuestion = (): NodeRow => ({ id: "", type: "question", text: "", help: "", answers: [], title: null, likelihood: "possible", explanation: "", manuals: [], next_steps: [], professional: false });
const toRows = (spec: FlowSpec): NodeRow[] => Object.entries(spec.nodes).map(([id, n]) => ({ ...newQuestion(), ...n, id }));
const toSpec = (start: string, disclaimer: string, rows: NodeRow[]): FlowSpec => ({
  start, disclaimer,
  nodes: Object.fromEntries(rows.map(({ id, ...n }): [string, FlowNode] => [id, n.type === "question"
    ? { ...n, title: null, likelihood: "possible", explanation: "", manuals: [], next_steps: [], professional: false }
    : { ...n, text: null, help: "", answers: [], next_steps: n.next_steps.filter(Boolean) }])),
});

export function AdminFlowList() {
  const q = useQuery({ queryKey: ["admin", "flows"], queryFn: () => api.get<FlowSummary[]>("/admin/flows") });
  return (
    <div>
      <Link to="/admin/flows/new" className="btn-primary">New troubleshooting guide</Link>
      {q.isLoading && <Loading />}
      {q.data?.length === 0 && <div className="mt-6"><Empty title="No troubleshooting guides yet" /></div>}
      <ul className="mt-6 divide-y divide-graphite-line rounded border border-graphite-line bg-surface">
        {q.data?.map((f) => (
          <li key={f.slug} className="flex flex-wrap items-center gap-3 p-4">
            <Link to={`/admin/flows/${f.slug}`} className="font-medium">{f.title}</Link>
            <span className="chip">{f.status}</span>
            <span className="font-mono text-xs text-graphite">revision {f.revision}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Preview({ spec }: { spec: FlowSpec }) {
  const [path, setPath] = useState<string[]>([spec.start]);
  useEffect(() => setPath([spec.start]), [spec.start]);
  const node = spec.nodes[path[path.length - 1]];
  return (
    <div className="rounded border border-dashed border-graphite-light bg-paper p-4">
      {!node ? <p className="text-sm text-danger">Node “{path[path.length - 1]}” doesn't exist.</p> : node.type === "question" ? (
        <>
          <p className="font-serif text-lg">{node.text || "(no question text)"}</p>
          {node.help && <p className="text-sm text-graphite">{node.help}</p>}
          <div className="mt-3 grid gap-2">{node.answers.map((a, i) => <button key={i} type="button" className="btn-secondary !justify-start" onClick={() => setPath([...path, a.next])}>{a.label || "(no label)"} <span className="ml-auto font-mono text-xs text-graphite">→ {a.next}</span></button>)}</div>
        </>
      ) : (
        <>
          <p className="eyebrow">{node.likelihood === "likely" ? "Likely cause" : "Possible cause"}</p>
          <p className="font-serif text-lg">{node.title}</p>
          <p className="mt-1 text-sm">{node.explanation}</p>
          {node.manuals.length > 0 && <p className="mt-2 font-mono text-xs">Manuals: {node.manuals.join(", ")}</p>}
        </>
      )}
      {path.length > 1 && <button type="button" className="mt-3 text-sm text-signal" onClick={() => setPath(path.slice(0, -1))}>Back</button>}
    </div>
  );
}

export function AdminFlowEditor() {
  const { slug: routeSlug } = useParams();
  const isNew = !routeSlug;
  const qc = useQueryClient();
  const nav = useNavigate();
  const existing = useQuery({ queryKey: ["admin", "flow", routeSlug], queryFn: () => api.get<AdminFlow>(`/admin/flows/${routeSlug}`), enabled: !isNew });
  const manuals = useQuery({ queryKey: ["admin", "manuals", ""], queryFn: () => api.get<ManualCard[]>("/admin/manuals") });
  const products = useQuery({ queryKey: ["products"], queryFn: () => api.get<ProductSummary[]>("/products") });
  const problems = useQuery({ queryKey: ["problems"], queryFn: () => api.get<Problem[]>("/problems") });
  const cats = useQuery({ queryKey: ["categories"], queryFn: () => api.get<Category[]>("/categories") });
  const [meta, setMeta] = useState({ slug: "", title: "", summary: "", status: "draft" as AdminFlow["status"], problem_slug: "", product_slug: "", category_slug: "" });
  const [start, setStart] = useState("start");
  const [disclaimer, setDisclaimer] = useState("These answers suggest possible causes. They can't confirm a fault without testing.");
  const [rows, setRows] = useState<NodeRow[]>([{ ...newQuestion(), id: "start" }]);

  useEffect(() => {
    const f = existing.data;
    if (f) {
      setMeta({ slug: f.slug, title: f.title, summary: f.summary, status: f.status, problem_slug: f.problem_slug ?? "", product_slug: f.product_slug ?? "", category_slug: f.category_slug ?? "" });
      setStart(f.spec.start); setDisclaimer(f.spec.disclaimer); setRows(toRows(f.spec));
    }
  }, [existing.data]);

  const spec = toSpec(start, disclaimer, rows);
  const save = useMutation({
    mutationFn: () => api.post<FlowSummary>("/admin/flows", { ...meta, problem_slug: meta.problem_slug || null, product_slug: meta.product_slug || null, category_slug: meta.category_slug || null, spec }),
    onSuccess: (f) => { qc.invalidateQueries({ queryKey: ["admin"] }); qc.invalidateQueries({ queryKey: ["flows"] }); qc.invalidateQueries({ queryKey: ["flow"] }); if (isNew) nav(`/admin/flows/${f.slug}`, { replace: true }); },
  });
  if (!isNew && existing.isLoading) return <Loading />;
  const ids = rows.map((r) => ({ value: r.id, label: r.id || "(unnamed)" })).filter((o) => o.value);
  const manualOpts = (manuals.data ?? []).map((m) => ({ value: m.slug, label: m.title }));

  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <form className="min-w-0 space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Link to="/admin/flows" className="text-sm">← Troubleshooting</Link>
        <Text label="Title" required value={meta.title} onChange={(v) => setMeta({ ...meta, title: v, slug: isNew ? slugify(v) : meta.slug })} />
        {isNew && <Text label="Slug" mono required value={meta.slug} onChange={(v) => setMeta({ ...meta, slug: slugify(v) })} />}
        <Text label="Summary" value={meta.summary} onChange={(v) => setMeta({ ...meta, summary: v })} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Status" value={meta.status} options={[{ value: "draft", label: "Draft" }, { value: "published", label: "Published" }, { value: "archived", label: "Archived" }]} onChange={(v) => v && setMeta({ ...meta, status: v })} />
          <Select label="Problem" value={meta.problem_slug} allowEmpty="None" options={(problems.data ?? []).map((p) => ({ value: p.slug, label: p.title }))} onChange={(v) => setMeta({ ...meta, problem_slug: v })} />
          <Select label="Product" value={meta.product_slug} allowEmpty="None" options={(products.data ?? []).map((p) => ({ value: p.slug, label: p.name }))} onChange={(v) => setMeta({ ...meta, product_slug: v })} />
          <Select label="Category" value={meta.category_slug} allowEmpty="None" options={(cats.data ?? []).map((c) => ({ value: c.slug, label: c.name }))} onChange={(v) => setMeta({ ...meta, category_slug: v })} />
        </div>
        <Text label="Disclaimer shown to users" multiline rows={2} value={disclaimer} onChange={setDisclaimer} />
        <Select label="First question" value={start} options={ids} onChange={(v) => v && setStart(v)} />
        <Repeater label="Questions and outcomes" items={rows} make={newQuestion} onChange={setRows} itemLabel={(r) => `${r.type === "question" ? "Q" : "Outcome"} · ${r.id || "unnamed"}`}
          render={(n, s) => (<>
            <div className="grid gap-3 sm:grid-cols-2">
              <Text label="Node id" mono value={n.id} onChange={(v) => s({ ...n, id: slugify(v) })} />
              <Select label="Type" value={n.type} options={[{ value: "question", label: "Question" }, { value: "outcome", label: "Outcome" }]} onChange={(v) => v && s({ ...n, type: v })} />
            </div>
            {n.type === "question" ? (<>
              <Text label="Question" value={n.text ?? ""} onChange={(v) => s({ ...n, text: v })} />
              <Text label="Help text" value={n.help} onChange={(v) => s({ ...n, help: v })} />
              <Repeater label="Answers" items={n.answers} make={() => ({ label: "", next: ids[0]?.value ?? "" })} onChange={(v) => s({ ...n, answers: v })}
                render={(a, sa) => (<div className="grid gap-3 sm:grid-cols-2"><Text label="Answer" value={a.label} onChange={(v) => sa({ ...a, label: v })} /><Select label="Goes to" value={a.next} options={ids} onChange={(v) => sa({ ...a, next: v })} /></div>)} />
            </>) : (<>
              <Text label="Cause" value={n.title ?? ""} onChange={(v) => s({ ...n, title: v })} />
              <Select label="How sure" value={n.likelihood} options={[{ value: "possible", label: "Possible cause" }, { value: "likely", label: "Likely cause" }]} onChange={(v) => v && s({ ...n, likelihood: v })} />
              <Text label="Explanation" multiline rows={3} value={n.explanation} onChange={(v) => s({ ...n, explanation: v })} />
              <StringList label="Next steps" items={n.next_steps} onChange={(v) => s({ ...n, next_steps: v })} />
              <Checks label="Linked manuals" options={manualOpts} value={n.manuals} onChange={(v) => s({ ...n, manuals: v })} />
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4" checked={n.professional} onChange={(e) => s({ ...n, professional: e.target.checked })} /> Needs a qualified technician</label>
            </>)}
          </>)} />
        <Errors lines={save.error ? validationLines(save.error) : []} />
        {save.isSuccess && <p role="status" className="text-sm text-verified">Saved.</p>}
        <button className="btn-primary" disabled={save.isPending || !meta.slug}>Save</button>
      </form>
      <aside aria-label="Preview" className="min-w-0"><div className="sticky top-20"><p className="mb-2 font-medium">Try it</p><Preview spec={spec} /></div></aside>
    </div>
  );
}
