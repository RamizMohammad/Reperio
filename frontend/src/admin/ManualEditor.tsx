import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Eye, Save } from "lucide-react";
import { VerificationBadge } from "@/components/Badges";
import { ErrorState, Loading } from "@/components/States";
import { api, validationLines } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { date, difficultyLabel, kindLabel, safetyLabel } from "@/lib/format";
import type {
  Category, Contribution, ManualCard, ManualContent, ManualDetail, Media, Part, Problem, ProductDetail, ProductSummary,
  RepairStep, RevisionMeta, Tool, Verification,
} from "@/lib/types";
import { StepView } from "@/manual/StepView";
import { Checks, Errors, Num, Repeater, Select, StringList, Text, slugify } from "./fields";
import { clean, emptyContent, emptyStep, normalize } from "./manualDefaults";

interface AdminManual {
  manual: ManualCard; product_slug: string | null; category_slug: string | null; problem_slugs: string[];
  latest: { number: number; content: ManualContent; change_note: string; created_at: string };
  published_revision: number | null; revisions: RevisionMeta[];
}

const hazardTypes = ["electrical", "battery", "mechanical", "chemical", "thermal", "pressure", "vehicle", "other"];
const opts = (r: Record<string, string>) => Object.entries(r).map(([value, label]) => ({ value, label }));
type Section = "basics" | "safety" | "tools" | "steps" | "completion" | "sources" | "json";

export default function ManualEditor() {
  const { slug: routeSlug } = useParams();
  const isNew = !routeSlug;
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const qc = useQueryClient();
  const { isAdmin } = useAuth();

  const existing = useQuery({ queryKey: ["admin", "manual", routeSlug], queryFn: () => api.get<AdminManual>(`/admin/manuals/${routeSlug}`), enabled: !isNew });
  const tools = useQuery({ queryKey: ["tools"], queryFn: () => api.get<Tool[]>("/tools") });
  const parts = useQuery({ queryKey: ["parts"], queryFn: () => api.get<Part[]>("/parts") });
  const media = useQuery({ queryKey: ["admin", "media"], queryFn: () => api.get<Media[]>("/admin/media") });
  const products = useQuery({ queryKey: ["products"], queryFn: () => api.get<ProductSummary[]>("/products") });
  const categories = useQuery({ queryKey: ["categories"], queryFn: () => api.get<Category[]>("/categories") });
  const problems = useQuery({ queryKey: ["problems"], queryFn: () => api.get<Problem[]>("/problems") });
  const fromId = sp.get("from");
  const source = useQuery({
    queryKey: ["admin", "contributions", "all"], queryFn: () => api.get<Contribution[]>("/admin/contributions"), enabled: isNew && Boolean(fromId),
  });

  const [content, setContent] = useState<ManualContent>(emptyContent);
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [productSlug, setProductSlug] = useState("");
  const [categorySlug, setCategorySlug] = useState("");
  const [problemSlugs, setProblemSlugs] = useState<string[]>([]);
  const [featured, setFeatured] = useState(false);
  const [changeNote, setChangeNote] = useState("");
  const [section, setSection] = useState<Section>("basics");
  const [jsonText, setJsonText] = useState("");
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [preview, setPreview] = useState(0);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (existing.data) {
      const d = existing.data;
      setContent(normalize(d.latest.content));
      setSlug(d.manual.slug);
      setProductSlug(d.product_slug ?? "");
      setCategorySlug(d.category_slug ?? "");
      setProblemSlugs(d.problem_slugs);
      setFeatured(d.manual.featured);
      setDirty(false);
    }
  }, [existing.data]);
  useEffect(() => {
    const c = source.data?.find((x) => String(x.id) === fromId);
    if (c) {
      setContent((prev) => ({ ...prev, title: c.title, problem_description: c.body }));
      if (c.product_slug) setProductSlug(c.product_slug);
      setChangeNote(`Drafted from community submission #${c.id}`);
    }
  }, [source.data, fromId]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const productDetail = useQuery({ queryKey: ["product", productSlug], queryFn: () => api.get<ProductDetail>(`/products/${productSlug}`), enabled: Boolean(productSlug) });
  const components = productDetail.data?.components ?? [];

  const set = <K extends keyof ManualContent>(k: K, v: ManualContent[K]) => { setContent((c) => ({ ...c, [k]: v })); setDirty(true); };
  const setStep = (i: number, s: RepairStep) => set("steps", content.steps.map((x, j) => (j === i ? s : x)));

  const toolOpts = (tools.data ?? []).map((t) => ({ value: t.slug, label: t.name }));
  const partOpts = (parts.data ?? []).map((p) => ({ value: p.slug, label: p.name }));
  const mediaBySlug = useMemo(() => Object.fromEntries((media.data ?? []).map((m) => [m.slug, m])), [media.data]);
  const assetOpts = (media.data ?? []).map((m) => ({ value: m.slug, label: `${m.title} (${m.kind})` }));

  const previewManual: ManualDetail = useMemo(() => ({
    id: 0, slug: slug || "preview", title: content.title, summary: content.summary, kind: content.kind, status: "draft",
    verification: "unreviewed", difficulty: content.difficulty, safety_level: content.safety_level,
    est_minutes_min: content.estimated_minutes.min, est_minutes_max: content.estimated_minutes.max, step_count: content.steps.length,
    tool_slugs: content.tools.map((t) => t.tool), featured, published_at: null, updated_at: new Date().toISOString(),
    product: null, category: null, content,
    revision: { id: 0, number: 0, change_note: "", created_at: new Date().toISOString(), author_name: null },
    tools: tools.data ?? [], parts: parts.data ?? [], assets: mediaBySlug, problems: [], product_components: components,
  }), [content, slug, featured, tools.data, parts.data, mediaBySlug, components]);

  const onFail = (e: unknown) => { setErrors(validationLines(e)); setNotice(null); };
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["admin"] });
    qc.invalidateQueries({ queryKey: ["manual"] });
    qc.invalidateQueries({ queryKey: ["manuals"] });
    qc.invalidateQueries({ queryKey: ["home"] });
  };
  const validate = useMutation({
    mutationFn: () => api.post<{ ok: boolean; steps: number }>("/admin/manuals/validate", clean(content)),
    onSuccess: (r) => { setErrors([]); setNotice(`Valid. ${r.steps} steps, all tools, parts and assets found.`); },
    onError: onFail,
  });
  const save = useMutation({
    mutationFn: async () => {
      const body = { content: clean(content), product_slug: productSlug || null, category_slug: categorySlug || null, problem_slugs: problemSlugs, featured };
      if (isNew) return api.post<{ slug: string }>("/admin/manuals", { ...body, slug, change_note: changeNote || "Initial draft" });
      return api.put<{ slug: string; revision: number }>(`/admin/manuals/${routeSlug}`, { ...body, change_note: changeNote || "Edited" });
    },
    onSuccess: (r) => {
      setErrors([]); setDirty(false); setChangeNote(""); invalidate();
      setNotice("revision" in r ? `Saved as revision ${r.revision}. It isn't live until you publish it.` : "Draft created.");
      if (isNew) nav(`/admin/manuals/${r.slug}`, { replace: true });
    },
    onError: onFail,
  });
  const status = useMutation({
    mutationFn: (b: { status: string; revision_number?: number; verification?: Verification }) => api.post(`/admin/manuals/${routeSlug}/status`, b),
    onSuccess: () => { setErrors([]); setNotice("Status updated."); invalidate(); },
    onError: onFail,
  });
  const del = useMutation({ mutationFn: () => api.del(`/admin/manuals/${routeSlug}`), onSuccess: () => { invalidate(); nav("/admin/manuals"); }, onError: onFail });

  if (!isNew && existing.isLoading) return <Loading />;
  if (!isNew && (existing.error || !existing.data)) return <ErrorState error={existing.error} retry={() => existing.refetch()} />;
  const meta = existing.data;

  const openJson = () => { setJsonText(JSON.stringify(clean(content), null, 2)); setJsonError(null); setSection("json"); };
  const applyJson = () => {
    try { setContent(normalize(JSON.parse(jsonText))); setJsonError(null); setDirty(true); setSection("basics"); }
    catch (e) { setJsonError(String(e)); }
  };
  const tabs: { id: Section; label: string }[] = [
    { id: "basics", label: "Basics" }, { id: "safety", label: "Safety" }, { id: "tools", label: "Tools and parts" },
    { id: "steps", label: `Steps (${content.steps.length})` }, { id: "completion", label: "Completion" }, { id: "sources", label: "Specs and sources" },
  ];
  const step = content.steps[Math.min(preview, content.steps.length - 1)];

  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          <Link to="/admin/manuals" className="text-sm">← Manuals</Link>
          {meta && <><span className="chip">{meta.manual.status}</span><VerificationBadge value={meta.manual.verification} /></>}
          {meta && meta.manual.status === "published" && <Link to={`/m/${meta.manual.slug}`} className="text-sm">View live</Link>}
        </div>
        <h2 className="mt-2 font-serif text-2xl">{isNew ? "New manual" : content.title || meta?.manual.title}</h2>

        <div className="mt-4 flex flex-wrap gap-1 border-b border-graphite-line" role="tablist">
          {tabs.map((t) => (
            <button key={t.id} role="tab" aria-selected={section === t.id} className={`-mb-px border-b-2 px-3 py-2 text-sm ${section === t.id ? "border-ink" : "border-transparent text-graphite"}`} onClick={() => setSection(t.id)}>{t.label}</button>
          ))}
          <button role="tab" aria-selected={section === "json"} className={`-mb-px ml-auto border-b-2 px-3 py-2 font-mono text-xs ${section === "json" ? "border-ink" : "border-transparent text-graphite"}`} onClick={openJson}>JSON</button>
        </div>

        <div className="mt-5 space-y-5">
          {section === "basics" && (
            <>
              <Text label="Title" required value={content.title} onChange={(v) => { set("title", v); if (isNew && !slugTouched) setSlug(slugify(v)); }} />
              {isNew && <Text label="URL slug" required mono value={slug} onChange={(v) => { setSlugTouched(true); setSlug(slugify(v)); }} />}
              <Text label="Summary" required multiline rows={2} value={content.summary} onChange={(v) => set("summary", v)} />
              <div className="grid gap-4 sm:grid-cols-3">
                <Select label="Type" value={content.kind} options={opts(kindLabel)} onChange={(v) => v && set("kind", v)} />
                <Select label="Difficulty" value={content.difficulty} options={opts(difficultyLabel) as { value: ManualContent["difficulty"]; label: string }[]} onChange={(v) => v && set("difficulty", v)} />
                <Select label="Safety level" value={content.safety_level} options={opts(safetyLabel) as { value: ManualContent["safety_level"]; label: string }[]} onChange={(v) => v && set("safety_level", v)} />
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <Num label="Minimum minutes" value={content.estimated_minutes.min} onChange={(v) => set("estimated_minutes", { ...content.estimated_minutes, min: v })} />
                <Num label="Maximum minutes" value={content.estimated_minutes.max} onChange={(v) => set("estimated_minutes", { ...content.estimated_minutes, max: v })} />
                <Text label="Skill level" required value={content.skill_level} placeholder="Comfortable with small screws" onChange={(v) => set("skill_level", v)} />
              </div>
              <Text label="Problem description" required multiline value={content.problem_description} onChange={(v) => set("problem_description", v)} />
              <Text label="Objective" required multiline rows={2} value={content.objective} onChange={(v) => set("objective", v)} />
              <div className="grid gap-4 sm:grid-cols-2">
                <StringList label="Covers" items={content.scope.covers} onChange={(v) => set("scope", { ...content.scope, covers: v })} />
                <StringList label="Does not cover" items={content.scope.excludes} onChange={(v) => set("scope", { ...content.scope, excludes: v })} />
              </div>
              <StringList label="Prerequisites" items={content.prerequisites} onChange={(v) => set("prerequisites", v)} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Select label="Product" value={productSlug} allowEmpty="No product" options={(products.data ?? []).map((p) => ({ value: p.slug, label: p.name }))} onChange={(v) => { setProductSlug(v); setDirty(true); }} />
                <Select label="Category" value={categorySlug} allowEmpty="Use the product's category" options={(categories.data ?? []).map((c) => ({ value: c.slug, label: c.name }))} onChange={(v) => { setCategorySlug(v); setDirty(true); }} />
              </div>
              <Checks label="Problems this fixes" options={(problems.data ?? []).map((p) => ({ value: p.slug, label: p.title }))} value={problemSlugs} onChange={(v) => { setProblemSlugs(v); setDirty(true); }} />
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4" checked={featured} onChange={(e) => { setFeatured(e.target.checked); setDirty(true); }} /> Feature on the homepage</label>
            </>
          )}

          {section === "safety" && (
            <>
              <Repeater label="Hazards" items={content.safety.hazards} make={() => ({ type: "other", text: "" })} onChange={(v) => set("safety", { ...content.safety, hazards: v })}
                render={(h, s) => (<>
                  <Select label="Type" value={h.type} options={hazardTypes.map((t) => ({ value: t, label: t }))} onChange={(v) => s({ ...h, type: v || "other" })} />
                  <Text label="Description" value={h.text} onChange={(v) => s({ ...h, text: v })} />
                </>)} />
              <StringList label="Isolation steps, in order" items={content.safety.isolation} onChange={(v) => set("safety", { ...content.safety, isolation: v })} />
              <StringList label="Protective equipment" items={content.safety.ppe} onChange={(v) => set("safety", { ...content.safety, ppe: v })} />
              <StringList label="General warnings" items={content.safety.warnings} onChange={(v) => set("safety", { ...content.safety, warnings: v })} />
              <Repeater label="Safety gates (must be confirmed before the steps open)" items={content.safety.gates} make={() => ({ id: "", title: "", text: "", requires: "acknowledge" as const })}
                itemLabel={(g) => g.id || "new gate"} onChange={(v) => set("safety", { ...content.safety, gates: v })}
                render={(g, s) => (<>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Text label="Gate id" mono value={g.id} onChange={(v) => s({ ...g, id: slugify(v) })} />
                    <Select label="Requires" value={g.requires} options={[{ value: "acknowledge", label: "Acknowledgement" }, { value: "qualification", label: "Qualified person" }]} onChange={(v) => s({ ...g, requires: (v || "acknowledge") as typeof g.requires })} />
                  </div>
                  <Text label="Title" value={g.title} onChange={(v) => s({ ...g, title: v })} />
                  <Text label="What the user confirms" multiline rows={2} value={g.text} onChange={(v) => s({ ...g, text: v })} />
                </>)} />
            </>
          )}

          {section === "tools" && (
            <>
              <Repeater label="Tools" items={content.tools} make={() => ({ tool: toolOpts[0]?.value ?? "", quantity: 1, purpose: "", notes: "", alternatives: [] })}
                itemLabel={(t) => tools.data?.find((x) => x.slug === t.tool)?.name ?? t.tool} onChange={(v) => set("tools", v)}
                render={(t, s) => (<>
                  <div className="grid gap-3 sm:grid-cols-[1fr_100px]">
                    <Select label="Tool" value={t.tool} options={toolOpts} onChange={(v) => s({ ...t, tool: v })} />
                    <Num label="Qty" min={1} value={t.quantity} onChange={(v) => s({ ...t, quantity: v })} />
                  </div>
                  <Text label="Purpose in this repair" value={t.purpose} onChange={(v) => s({ ...t, purpose: v })} />
                  <Text label="Notes" value={t.notes} onChange={(v) => s({ ...t, notes: v })} />
                  <StringList label="Alternatives" items={t.alternatives} onChange={(v) => s({ ...t, alternatives: v })} />
                </>)} />
              <p className="text-sm text-graphite">Missing a tool? <Link to="/admin/catalog?tab=tools">Add it to the catalog</Link>.</p>
              <Repeater label="Parts" items={content.parts} make={() => ({ part: partOpts[0]?.value ?? "", quantity: 1, notes: "" })}
                itemLabel={(p) => parts.data?.find((x) => x.slug === p.part)?.name ?? p.part} onChange={(v) => set("parts", v)}
                render={(p, s) => (<>
                  <div className="grid gap-3 sm:grid-cols-[1fr_100px]">
                    <Select label="Part" value={p.part} options={partOpts} onChange={(v) => s({ ...p, part: v })} />
                    <Num label="Qty" min={1} value={p.quantity} onChange={(v) => s({ ...p, quantity: v })} />
                  </div>
                  <Text label="Notes" value={p.notes} onChange={(v) => s({ ...p, notes: v })} />
                </>)} />
            </>
          )}

          {section === "steps" && (
            <Repeater label="Steps" items={content.steps} make={emptyStep} onChange={(v) => set("steps", v)}
              itemLabel={(s, i) => `Step ${i + 1}${s.title ? ` · ${s.title}` : ""}`}
              render={(s, setS, i) => {
                const asset = s.visual ? mediaBySlug[s.visual.asset] : undefined;
                const spec = asset?.kind === "diagram" ? (asset.spec as { views?: { id: string; label: string }[]; sequences?: { id: string; title: string }[] } | null) : null;
                return (
                  <details open={i === preview} onToggle={(e) => (e.target as HTMLDetailsElement).open && setPreview(i)}>
                    <summary className="cursor-pointer text-sm text-signal">Edit step</summary>
                    <div className="mt-3 space-y-3">
                      <Text label="Title" required value={s.title} onChange={(v) => setS({ ...s, title: v })} />
                      <Text label="Objective" required value={s.objective} onChange={(v) => setS({ ...s, objective: v })} />
                      <Text label="Instructions" required multiline rows={4} value={s.description} onChange={(v) => setS({ ...s, description: v })} />
                      <Text label="Extra detail" multiline rows={2} value={s.details} onChange={(v) => setS({ ...s, details: v })} />
                      <div className="grid gap-3 sm:grid-cols-3">
                        <Select label="Visual" value={s.visual?.asset ?? ""} allowEmpty="None" options={assetOpts} onChange={(v) => setS({ ...s, visual: v ? { asset: v, view: null, sequence: null, caption: s.visual?.caption ?? "" } : null })} />
                        {spec?.views?.length ? <Select label="View" value={s.visual?.view ?? ""} allowEmpty="Default" options={spec.views.map((x) => ({ value: x.id, label: x.label }))} onChange={(v) => s.visual && setS({ ...s, visual: { ...s.visual, view: v || null } })} /> : <div />}
                        {spec?.sequences?.length ? <Select label="Animation" value={s.visual?.sequence ?? ""} allowEmpty="None" options={spec.sequences.map((x) => ({ value: x.id, label: x.title }))} onChange={(v) => s.visual && setS({ ...s, visual: { ...s.visual, sequence: v || null } })} /> : <div />}
                      </div>
                      {s.visual && <Text label="Visual caption" value={s.visual.caption} onChange={(v) => setS({ ...s, visual: { ...s.visual!, caption: v } })} />}
                      <Checks label="Highlighted components" options={components.map((c) => ({ value: c.id, label: c.name }))} value={s.highlighted_components} onChange={(v) => setS({ ...s, highlighted_components: v })} />
                      <Checks label="Tools used in this step" options={content.tools.map((t) => ({ value: t.tool, label: tools.data?.find((x) => x.slug === t.tool)?.name ?? t.tool }))} value={s.tools} onChange={(v) => setS({ ...s, tools: v })} />
                      <Repeater label="Warnings" items={s.warnings} make={() => ({ level: "caution" as const, text: "" })} onChange={(v) => setS({ ...s, warnings: v })}
                        render={(w, sw) => (<>
                          <Select label="Level" value={w.level} options={[{ value: "note", label: "Note" }, { value: "caution", label: "Caution" }, { value: "danger", label: "Danger" }]} onChange={(v) => sw({ ...w, level: (v || "caution") as typeof w.level })} />
                          <Text label="Text" value={w.text} onChange={(v) => sw({ ...w, text: v })} />
                        </>)} />
                      <Text label="Expected result" value={s.expected_result} onChange={(v) => setS({ ...s, expected_result: v })} />
                      <Text label="How to check" value={s.verification} onChange={(v) => setS({ ...s, verification: v })} />
                      <StringList label="Troubleshooting" items={s.troubleshooting} onChange={(v) => setS({ ...s, troubleshooting: v })} />
                    </div>
                  </details>
                );
              }} />
          )}

          {section === "completion" && (
            <>
              <StringList label="Final checks" items={content.completion.final_checks} onChange={(v) => set("completion", { ...content.completion, final_checks: v })} />
              <StringList label="Testing procedure" items={content.completion.testing_procedure} onChange={(v) => set("completion", { ...content.completion, testing_procedure: v })} />
              <Text label="Expected condition" multiline rows={2} value={content.completion.expected_condition} onChange={(v) => set("completion", { ...content.completion, expected_condition: v })} />
              <StringList label="Verification tests" items={content.completion.verification_tests} onChange={(v) => set("completion", { ...content.completion, verification_tests: v })} />
              <StringList label="Possible issues after the repair" items={content.completion.post_repair_issues} onChange={(v) => set("completion", { ...content.completion, post_repair_issues: v })} />
              <StringList label="Maintenance" items={content.completion.maintenance} onChange={(v) => set("completion", { ...content.completion, maintenance: v })} />
            </>
          )}

          {section === "sources" && (
            <>
              <p className="rounded border border-caution/40 bg-caution-soft p-3 text-sm">Mark a value as sourced only when a cited reference states it. Anything else stays “requires verification”.</p>
              <Repeater label="Key values" items={content.specifications} make={() => ({ label: "", value: "", verification: "requires_verification" as const, source: null })} onChange={(v) => set("specifications", v)}
                render={(x, s) => (<>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Text label="Label" value={x.label} onChange={(v) => s({ ...x, label: v })} />
                    <Text label="Value" value={x.value} onChange={(v) => s({ ...x, value: v })} />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Select label="Status" value={x.verification} options={[{ value: "sourced", label: "Sourced" }, { value: "requires_verification", label: "Requires verification" }]} onChange={(v) => s({ ...x, verification: (v || "requires_verification") as typeof x.verification })} />
                    <Text label="Source" value={x.source ?? ""} onChange={(v) => s({ ...x, source: v })} />
                  </div>
                </>)} />
              <Repeater label="References" items={content.references} make={() => ({ title: "", publisher: "", url: null, accessed: null, note: null })} onChange={(v) => set("references", v)}
                render={(r, s) => (<>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Text label="Title" value={r.title} onChange={(v) => s({ ...r, title: v })} />
                    <Text label="Publisher" value={r.publisher} onChange={(v) => s({ ...r, publisher: v })} />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Text label="URL" value={r.url ?? ""} onChange={(v) => s({ ...r, url: v })} />
                    <Text label="Accessed (YYYY-MM-DD)" value={r.accessed ?? ""} onChange={(v) => s({ ...r, accessed: v })} />
                  </div>
                  <Text label="Note" value={r.note ?? ""} onChange={(v) => s({ ...r, note: v })} />
                </>)} />
            </>
          )}

          {section === "json" && (
            <>
              <p className="text-sm text-graphite">The whole manual as a JSON document. Apply to load it back into the form.</p>
              <textarea aria-label="Manual JSON" className="input min-h-[480px] font-mono text-xs" spellCheck={false} value={jsonText} onChange={(e) => setJsonText(e.target.value)} />
              {jsonError && <p role="alert" className="text-sm text-danger">{jsonError}</p>}
              <button type="button" className="btn-secondary" onClick={applyJson}>Apply JSON</button>
            </>
          )}
        </div>

        <div className="sticky bottom-0 mt-8 space-y-3 border-t border-graphite-line bg-paper py-4">
          <Errors lines={errors} />
          {notice && <p role="status" className="flex items-center gap-2 text-sm text-verified"><CheckCircle2 size={16} aria-hidden="true" />{notice}</p>}
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[220px] flex-1"><Text label="Change note" value={changeNote} placeholder={isNew ? "Initial draft" : "What changed and why"} onChange={setChangeNote} /></div>
            <button type="button" className="btn-secondary" onClick={() => validate.mutate()} disabled={validate.isPending}>Validate</button>
            <button type="button" className="btn-primary" onClick={() => save.mutate()} disabled={save.isPending || (isNew && !slug)}><Save size={16} aria-hidden="true" /> {isNew ? "Create draft" : "Save revision"}</button>
          </div>
          {dirty && <p className="text-xs text-caution">Unsaved changes</p>}
        </div>

        {meta && (
          <section className="mt-8 space-y-4" aria-labelledby="pub-h">
            <h3 id="pub-h" className="font-serif text-xl">Publishing</h3>
            <div className="flex flex-wrap gap-2">
              {meta.manual.status !== "in_review" && <button className="btn-secondary" onClick={() => status.mutate({ status: "in_review" })}>Send for review</button>}
              <button className="btn-primary" onClick={() => status.mutate({ status: "published", revision_number: meta.latest.number })}>Publish revision {meta.latest.number}</button>
              {meta.manual.status !== "draft" && <button className="btn-secondary" onClick={() => status.mutate({ status: "draft" })}>Back to draft</button>}
              {meta.manual.status !== "archived" && <button className="btn-secondary" onClick={() => status.mutate({ status: "archived" })}>Archive</button>}
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <Select<Verification> label="Review status" value={meta.manual.verification}
                options={[{ value: "unreviewed", label: "Not yet reviewed" }, { value: "community", label: "Community contributed" }, ...(isAdmin ? [{ value: "verified" as const, label: "Technically verified" }] : [])]}
                onChange={(v) => v && status.mutate({ status: meta.manual.status, verification: v })} />
              {!isAdmin && <p className="pb-2 text-xs text-graphite">Only administrators can mark a manual as technically verified.</p>}
            </div>
            <div>
              <p className="eyebrow">Revisions</p>
              <ul className="mt-2 divide-y divide-graphite-line rounded border border-graphite-line bg-surface text-sm">
                {meta.revisions.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-3 p-3">
                    <span className="font-mono">#{r.number}</span>
                    <span className="min-w-0 flex-1">{r.change_note}<span className="block text-xs text-graphite">{r.author_name ?? "System"} · {date(r.created_at)}</span></span>
                    {meta.published_revision === r.number ? <span className="chip !border-verified !text-verified">Live</span> : (
                      <button className="text-sm text-signal" onClick={() => status.mutate({ status: "published", revision_number: r.number })}>Publish this one</button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
            {isAdmin && (
              <button className="btn-danger" onClick={() => { if (window.confirm(`Delete “${meta.manual.title}” and all its revisions? This can't be undone.`)) del.mutate(); }}>Delete manual</button>
            )}
          </section>
        )}
      </div>

      <aside className="min-w-0" aria-label="Live preview">
        <div className="sticky top-20 space-y-3">
          <div className="flex items-center gap-2">
            <Eye size={16} aria-hidden="true" />
            <p className="font-medium">Live preview</p>
            <select aria-label="Preview step" className="input ml-auto !w-auto" value={Math.min(preview, content.steps.length - 1)} onChange={(e) => setPreview(Number(e.target.value))}>
              {content.steps.map((s, i) => <option key={i} value={i}>Step {i + 1}{s.title ? `: ${s.title}` : ""}</option>)}
            </select>
          </div>
          <div className="max-h-[80vh] overflow-auto rounded border border-dashed border-graphite-light bg-paper p-4">
            {step ? <StepView manual={previewManual} step={step} index={Math.min(preview, content.steps.length - 1)} autoplay={false} /> : <p className="text-sm text-graphite">Add a step to preview it.</p>}
          </div>
        </div>
      </aside>
    </div>
  );
}
