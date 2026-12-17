import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Icon, iconNames } from "@/components/Icon";
import { Loading } from "@/components/States";
import { api, validationLines } from "@/lib/api";
import type { Category, Manufacturer, Media, Part, Problem, ProductSummary, Tool } from "@/lib/types";
import { Errors, Num, Repeater, Select, StringList, Text, slugify } from "./fields";

type Tab = "categories" | "manufacturers" | "products" | "tools" | "parts" | "problems";
const tabs: { id: Tab; label: string }[] = [
  { id: "categories", label: "Categories" }, { id: "manufacturers", label: "Manufacturers" }, { id: "products", label: "Products" },
  { id: "tools", label: "Tools" }, { id: "parts", label: "Parts" }, { id: "problems", label: "Problems" },
];

/** Shared list + form layout: pick a row to edit, or start a new one. Saving upserts by slug. */
function Editor<T extends { slug: string }>({ kind, rows, label, empty, load, form, endpoint }: {
  kind: string; rows: { slug: string; name: string }[] | undefined; label: string; empty: () => T;
  load?: (slug: string) => Promise<T>; form: (v: T, set: (v: T) => void, isNew: boolean) => React.ReactNode; endpoint: string;
}) {
  const qc = useQueryClient();
  const [value, setValue] = useState<T>(empty);
  const [isNew, setIsNew] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: () => api.post(endpoint, value),
    onSuccess: () => { setMsg(`Saved ${label.toLowerCase()} “${value.slug}”.`); setIsNew(false); qc.invalidateQueries(); },
  });
  const pick = async (slug: string) => {
    setMsg(null); save.reset();
    if (load) setValue(await load(slug));
    setIsNew(false);
  };
  return (
    <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
      <div>
        <button className="btn-secondary w-full" onClick={() => { setValue(empty()); setIsNew(true); setMsg(null); save.reset(); }}>New {label.toLowerCase()}</button>
        {!rows ? <Loading /> : (
          <ul className="mt-3 max-h-[60vh] divide-y divide-graphite-line overflow-auto rounded border border-graphite-line bg-surface text-sm">
            {rows.map((r) => (
              <li key={r.slug}><button className={`w-full p-2 text-left hover:bg-paper ${!isNew && value.slug === r.slug ? "bg-blueprint" : ""}`} onClick={() => pick(r.slug)}>{r.name}<span className="block font-mono text-xs text-graphite">{r.slug}</span></button></li>
            ))}
          </ul>
        )}
      </div>
      <form className="card space-y-4 p-5" onSubmit={(e) => { e.preventDefault(); save.mutate(); }} aria-label={`${kind} form`}>
        <h2 className="font-serif text-xl">{isNew ? `New ${label.toLowerCase()}` : `Edit ${value.slug}`}</h2>
        {form(value, setValue, isNew)}
        <Errors lines={save.error ? validationLines(save.error) : []} />
        {msg && <p role="status" className="text-sm text-verified">{msg}</p>}
        <button className="btn-primary" disabled={save.isPending || !value.slug}>Save</button>
      </form>
    </div>
  );
}

function SlugField<T extends { slug: string }>({ v, set, isNew }: { v: T; set: (v: T) => void; isNew: boolean }) {
  return isNew ? <Text label="Slug" mono required value={v.slug} onChange={(s) => set({ ...v, slug: slugify(s) })} /> : null;
}
function IconField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex items-end gap-3">
      <div className="flex-1"><Select label="Icon" value={value} options={iconNames.map((n) => ({ value: n, label: n }))} onChange={(v) => onChange(v || "box")} /></div>
      <span className="flex h-10 w-10 items-center justify-center rounded border border-graphite-line bg-surface"><Icon name={value} size={18} /></span>
    </div>
  );
}

export default function AdminCatalog() {
  const [sp, setSp] = useSearchParams();
  const tab = (sp.get("tab") as Tab) || "categories";
  const cats = useQuery({ queryKey: ["categories"], queryFn: () => api.get<Category[]>("/categories") });
  const makers = useQuery({ queryKey: ["manufacturers"], queryFn: () => api.get<Manufacturer[]>("/manufacturers") });
  const products = useQuery({ queryKey: ["products"], queryFn: () => api.get<ProductSummary[]>("/products") });
  const tools = useQuery({ queryKey: ["tools"], queryFn: () => api.get<Tool[]>("/tools") });
  const parts = useQuery({ queryKey: ["parts"], queryFn: () => api.get<Part[]>("/parts") });
  const problems = useQuery({ queryKey: ["problems"], queryFn: () => api.get<Problem[]>("/problems") });
  const media = useQuery({ queryKey: ["admin", "media"], queryFn: () => api.get<Media[]>("/admin/media") });
  const catOpts = (cats.data ?? []).map((c) => ({ value: c.slug, label: c.name }));
  useEffect(() => { if (!tabs.some((t) => t.id === tab)) setSp({ tab: "categories" }); }, [tab, setSp]);

  return (
    <div>
      <div className="mb-6 flex flex-wrap gap-2">
        {tabs.map((t) => <button key={t.id} className={`chip ${tab === t.id ? "!border-ink !bg-ink !text-white" : ""}`} aria-pressed={tab === t.id} onClick={() => setSp({ tab: t.id })}>{t.label}</button>)}
      </div>

      {tab === "categories" && (
        <Editor key="c" kind="category" label="Category" endpoint="/admin/categories" rows={cats.data?.map((c) => ({ slug: c.slug, name: c.name }))}
          empty={() => ({ slug: "", name: "", description: "", intro: "", icon: "box", sort_order: 0, parent_slug: null as string | null })}
          load={async (s) => { const c = cats.data!.find((x) => x.slug === s)!; return { slug: c.slug, name: c.name, description: c.description, intro: c.intro, icon: c.icon, sort_order: c.sort_order, parent_slug: cats.data!.find((x) => x.id === c.parent_id)?.slug ?? null }; }}
          form={(v, set, isNew) => (<>
            <Text label="Name" required value={v.name} onChange={(n) => set({ ...v, name: n, slug: isNew ? slugify(n) : v.slug })} />
            <SlugField v={v} set={set} isNew={isNew} />
            <Text label="Short description" value={v.description} onChange={(x) => set({ ...v, description: x })} />
            <Text label="Introduction" multiline value={v.intro} onChange={(x) => set({ ...v, intro: x })} />
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2"><IconField value={v.icon} onChange={(x) => set({ ...v, icon: x })} /></div>
              <Num label="Sort order" value={v.sort_order} onChange={(x) => set({ ...v, sort_order: x })} />
            </div>
            <Select label="Parent category" value={v.parent_slug ?? ""} allowEmpty="Top level" options={catOpts.filter((o) => o.value !== v.slug)} onChange={(x) => set({ ...v, parent_slug: x || null })} />
          </>)} />
      )}

      {tab === "manufacturers" && (
        <Editor key="m" kind="manufacturer" label="Manufacturer" endpoint="/admin/manufacturers" rows={makers.data?.map((m) => ({ slug: m.slug, name: m.name }))}
          empty={() => ({ slug: "", name: "", website: null as string | null, description: "" })}
          load={async (s) => { const m = makers.data!.find((x) => x.slug === s)!; return { slug: m.slug, name: m.name, website: m.website, description: m.description }; }}
          form={(v, set, isNew) => (<>
            <Text label="Name" required value={v.name} onChange={(n) => set({ ...v, name: n, slug: isNew ? slugify(n) : v.slug })} />
            <SlugField v={v} set={set} isNew={isNew} />
            <Text label="Website" value={v.website ?? ""} onChange={(x) => set({ ...v, website: x || null })} />
            <Text label="Description" multiline value={v.description} onChange={(x) => set({ ...v, description: x })} />
          </>)} />
      )}

      {tab === "products" && (
        <Editor key="p" kind="product" label="Product" endpoint="/admin/products" rows={products.data?.map((p) => ({ slug: p.slug, name: p.name }))}
          empty={() => ({ slug: "", name: "", model_number: null as string | null, family: null as string | null, overview: "", specifications: [] as { label: string; value: string; verification: string; source: string | null }[], components: [] as { id: string; name: string; description: string }[], aliases: [] as string[], manufacturer_slug: null as string | null, category_slug: null as string | null, diagram_slug: null as string | null, image_key: null as string | null })}
          load={(s) => api.get(`/admin/products/${s}`)}
          form={(v, set, isNew) => (<>
            <Text label="Name" required value={v.name} onChange={(n) => set({ ...v, name: n, slug: isNew ? slugify(n) : v.slug })} />
            <SlugField v={v} set={set} isNew={isNew} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Text label="Model number" value={v.model_number ?? ""} onChange={(x) => set({ ...v, model_number: x || null })} />
              <Text label="Family or series" value={v.family ?? ""} onChange={(x) => set({ ...v, family: x || null })} />
              <Select label="Manufacturer" value={v.manufacturer_slug ?? ""} allowEmpty="None" options={(makers.data ?? []).map((m) => ({ value: m.slug, label: m.name }))} onChange={(x) => set({ ...v, manufacturer_slug: x || null })} />
              <Select label="Category" value={v.category_slug ?? ""} allowEmpty="None" options={catOpts} onChange={(x) => set({ ...v, category_slug: x || null })} />
            </div>
            <Text label="Overview" multiline value={v.overview} onChange={(x) => set({ ...v, overview: x })} />
            <Select label="Component diagram" value={v.diagram_slug ?? ""} allowEmpty="None" options={(media.data ?? []).filter((m) => m.kind === "diagram" || m.kind === "model3d").map((m) => ({ value: m.slug, label: m.title }))} onChange={(x) => set({ ...v, diagram_slug: x || null })} />
            <StringList label="Other names" items={v.aliases} onChange={(x) => set({ ...v, aliases: x })} />
            <Repeater label="Components (ids match diagram elements)" items={v.components} make={() => ({ id: "", name: "", description: "" })} onChange={(x) => set({ ...v, components: x })}
              render={(c, s) => (<div className="grid gap-3 sm:grid-cols-[160px_1fr]"><Text label="Id" mono value={c.id} onChange={(x) => s({ ...c, id: slugify(x) })} /><Text label="Name" value={c.name} onChange={(x) => s({ ...c, name: x })} /><div className="sm:col-span-2"><Text label="What it does" value={c.description ?? ""} onChange={(x) => s({ ...c, description: x })} /></div></div>)} />
            <Repeater label="Specifications" items={v.specifications} make={() => ({ label: "", value: "", verification: "requires_verification", source: null })} onChange={(x) => set({ ...v, specifications: x })}
              render={(c, s) => (<div className="grid gap-3 sm:grid-cols-2">
                <Text label="Label" value={c.label} onChange={(x) => s({ ...c, label: x })} />
                <Text label="Value" value={c.value} onChange={(x) => s({ ...c, value: x })} />
                <Select label="Status" value={c.verification} options={[{ value: "sourced", label: "Sourced" }, { value: "requires_verification", label: "Requires verification" }]} onChange={(x) => s({ ...c, verification: x || "requires_verification" })} />
                <Text label="Source" value={c.source ?? ""} onChange={(x) => s({ ...c, source: x || null })} />
              </div>)} />
          </>)} />
      )}

      {tab === "tools" && (
        <Editor key="t" kind="tool" label="Tool" endpoint="/admin/tools" rows={tools.data?.map((t) => ({ slug: t.slug, name: t.name }))}
          empty={() => ({ slug: "", name: "", purpose: "", specification: "", icon: "wrench", image_key: null as string | null, alternatives: [] as string[] })}
          load={async (s) => { const t = tools.data!.find((x) => x.slug === s)!; return { slug: t.slug, name: t.name, purpose: t.purpose, specification: t.specification, icon: t.icon, image_key: null, alternatives: t.alternatives }; }}
          form={(v, set, isNew) => (<>
            <Text label="Name" required value={v.name} onChange={(n) => set({ ...v, name: n, slug: isNew ? slugify(n) : v.slug })} />
            <SlugField v={v} set={set} isNew={isNew} />
            <Text label="Purpose" value={v.purpose} onChange={(x) => set({ ...v, purpose: x })} />
            <Text label="Specification" value={v.specification} onChange={(x) => set({ ...v, specification: x })} />
            <IconField value={v.icon} onChange={(x) => set({ ...v, icon: x })} />
            <StringList label="Alternatives" items={v.alternatives} onChange={(x) => set({ ...v, alternatives: x })} />
          </>)} />
      )}

      {tab === "parts" && (
        <Editor key="pa" kind="part" label="Part" endpoint="/admin/parts" rows={parts.data?.map((p) => ({ slug: p.slug, name: p.name }))}
          empty={() => ({ slug: "", name: "", reference_number: null as string | null, function: "", compatibility: "", replacement_info: "", verification: "requires_verification", image_key: null as string | null })}
          load={async (s) => { const p = parts.data!.find((x) => x.slug === s)!; return { slug: p.slug, name: p.name, reference_number: p.reference_number, function: p.function, compatibility: p.compatibility, replacement_info: p.replacement_info, verification: p.verification, image_key: null }; }}
          form={(v, set, isNew) => (<>
            <Text label="Name" required value={v.name} onChange={(n) => set({ ...v, name: n, slug: isNew ? slugify(n) : v.slug })} />
            <SlugField v={v} set={set} isNew={isNew} />
            <Text label="Reference number" value={v.reference_number ?? ""} onChange={(x) => set({ ...v, reference_number: x || null })} />
            <Text label="Function" value={v.function} onChange={(x) => set({ ...v, function: x })} />
            <Text label="Compatibility" multiline rows={2} value={v.compatibility} onChange={(x) => set({ ...v, compatibility: x })} />
            <Text label="Replacement information" multiline rows={2} value={v.replacement_info} onChange={(x) => set({ ...v, replacement_info: x })} />
            <Select label="Status" value={v.verification} options={[{ value: "sourced", label: "Sourced" }, { value: "requires_verification", label: "Requires verification" }]} onChange={(x) => set({ ...v, verification: x || "requires_verification" })} />
          </>)} />
      )}

      {tab === "problems" && (
        <Editor key="pr" kind="problem" label="Problem" endpoint="/admin/problems" rows={problems.data?.map((p) => ({ slug: p.slug, name: p.title }))}
          empty={() => ({ slug: "", title: "", description: "", icon: "alert", symptoms: [] as string[], error_codes: [] as string[], category_slug: null as string | null })}
          load={async (s) => { const p = problems.data!.find((x) => x.slug === s)!; return { slug: p.slug, title: p.title, description: p.description, icon: p.icon, symptoms: p.symptoms, error_codes: p.error_codes, category_slug: p.category?.slug ?? null }; }}
          form={(v, set, isNew) => (<>
            <Text label="Title" required value={v.title} onChange={(n) => set({ ...v, title: n, slug: isNew ? slugify(n) : v.slug })} />
            <SlugField v={v} set={set} isNew={isNew} />
            <Text label="Description" multiline value={v.description} onChange={(x) => set({ ...v, description: x })} />
            <IconField value={v.icon} onChange={(x) => set({ ...v, icon: x })} />
            <Select label="Category" value={v.category_slug ?? ""} allowEmpty="None" options={catOpts} onChange={(x) => set({ ...v, category_slug: x || null })} />
            <StringList label="Symptoms" items={v.symptoms} onChange={(x) => set({ ...v, symptoms: x })} />
            <StringList label="Error codes" items={v.error_codes} onChange={(x) => set({ ...v, error_codes: x })} />
          </>)} />
      )}
    </div>
  );
}
