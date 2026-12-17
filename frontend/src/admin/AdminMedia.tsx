import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Upload } from "lucide-react";
import { Empty, Loading } from "@/components/States";
import { api, validationLines } from "@/lib/api";
import type { Media, MediaKind } from "@/lib/types";
import { AssetView } from "@/viewer/AssetView";
import { Errors, Select, Text, slugify } from "./fields";

const kindLabel: Record<MediaKind, string> = { diagram: "SVG diagram", model3d: "3D model", lottie: "Lottie animation", image: "Image" };

const diagramStarter = {
  viewBox: "0 0 400 240",
  note: "Schematic, not to scale",
  layers: [{ id: "body", name: "Body", visible: true }, { id: "parts", name: "Parts", visible: true }],
  elements: [
    { id: "case", layer: "body", shape: "rect", role: "body", label: "Case", attrs: { x: 40, y: 40, width: 320, height: 160, rx: 8 } },
    { id: "cover", layer: "parts", shape: "rect", role: "part", label: "Cover", component: null, attrs: { x: 140, y: 90, width: 120, height: 60, rx: 4 }, explode: { dx: 0, dy: -60 } },
  ],
  callouts: [{ target: "cover", x: 300, y: 70, text: "Cover" }],
  views: [{ id: "closed", label: "Closed", layers: ["body", "parts"] }, { id: "open", label: "Cover off", layers: ["body"] }],
  sequences: [{ id: "remove-cover", title: "Remove the cover", loop: false, frames: [
    { duration: 1, caption: "Find the cover", highlight: ["cover"], hidden: [], show: [], transforms: {} },
    { duration: 1.2, caption: "Lift it up", highlight: ["cover"], hidden: [], show: [], transforms: { cover: { dy: -60 } } },
  ] }],
};
const modelStarter = {
  note: "Simplified model, not to scale", gltf_url: null, camera: [4, 3, 5],
  parts: [{ id: "base", label: "Base", geometry: "box", size: [3, 0.3, 2], position: [0, 0, 0], rotation: [0, 0, 0], color: "#9CA3AF", component: null, explode: [0, -0.5, 0] }],
};

export function AdminMediaList() {
  const q = useQuery({ queryKey: ["admin", "media"], queryFn: () => api.get<Media[]>("/admin/media") });
  return (
    <div>
      <div className="flex flex-wrap gap-3">
        <Link to="/admin/media/new" className="btn-primary">New diagram or model</Link>
        <Link to="/admin/media/upload" className="btn-secondary"><Upload size={16} aria-hidden="true" /> Upload a file</Link>
      </div>
      {q.isLoading && <Loading />}
      {q.data?.length === 0 && <div className="mt-6"><Empty title="No media yet" /></div>}
      <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {q.data?.map((m) => (
          <li key={m.slug}>
            <Link to={`/admin/media/${m.slug}`} className="block h-full rounded border border-graphite-line bg-surface p-4 no-underline hover:border-ink">
              <span className="eyebrow">{kindLabel[m.kind]}</span>
              <span className="mt-1 block font-medium">{m.title}</span>
              <span className="block font-mono text-xs text-graphite">{m.slug}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function AdminMediaUpload() {
  const qc = useQueryClient();
  const nav = useNavigate();
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [kind, setKind] = useState<"image" | "lottie" | "model3d">("image");
  const [alt, setAlt] = useState("");
  const [credit, setCredit] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const up = useMutation({
    mutationFn: () => {
      const f = new FormData();
      f.append("slug", slug); f.append("kind", kind); f.append("title", title); f.append("alt", alt); f.append("credit", credit);
      f.append("file", file!);
      return api.post<Media>("/admin/media/upload", f);
    },
    onSuccess: (m) => { qc.invalidateQueries({ queryKey: ["admin", "media"] }); nav(`/admin/media/${m.slug}`); },
  });
  return (
    <form className="card max-w-xl space-y-4 p-5" onSubmit={(e) => { e.preventDefault(); up.mutate(); }}>
      <Link to="/admin/media" className="text-sm">← Media</Link>
      <h2 className="font-serif text-xl">Upload a file</h2>
      <Text label="Title" required value={title} onChange={(v) => { setTitle(v); setSlug(slugify(v)); }} />
      <Text label="Slug" mono required value={slug} onChange={(v) => setSlug(slugify(v))} />
      <Select label="Kind" value={kind} options={[{ value: "image", label: "Image (PNG, JPEG, WebP, SVG)" }, { value: "lottie", label: "Lottie animation (JSON)" }, { value: "model3d", label: "3D model (GLB)" }]} onChange={(v) => v && setKind(v)} />
      <div>
        <label htmlFor="up-file" className="label">File</label>
        <input id="up-file" type="file" required className="block text-sm" accept={kind === "image" ? "image/png,image/jpeg,image/webp,image/svg+xml" : kind === "lottie" ? "application/json,.json" : ".glb,model/gltf-binary"} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      </div>
      <Text label="Alt text" value={alt} onChange={setAlt} placeholder="Describe what the picture shows" />
      <Text label="Credit and licence" value={credit} onChange={setCredit} />
      <Errors lines={up.error ? validationLines(up.error) : []} />
      <button className="btn-primary" disabled={up.isPending || !file || !slug}>{up.isPending ? "Uploading" : "Upload"}</button>
    </form>
  );
}

export function AdminMediaEditor() {
  const { slug: routeSlug } = useParams();
  const isNew = !routeSlug;
  const qc = useQueryClient();
  const nav = useNavigate();
  const list = useQuery({ queryKey: ["admin", "media"], queryFn: () => api.get<Media[]>("/admin/media") });
  const asset = list.data?.find((m) => m.slug === routeSlug);
  const [kind, setKind] = useState<MediaKind>("diagram");
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [alt, setAlt] = useState("");
  const [credit, setCredit] = useState("");
  const [text, setText] = useState(JSON.stringify(diagramStarter, null, 2));
  const [parsed, setParsed] = useState<Record<string, unknown> | null>(diagramStarter);
  const [parseError, setParseError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    if (asset) {
      setKind(asset.kind); setTitle(asset.title); setSlug(asset.slug); setAlt(asset.alt); setCredit(asset.credit);
      setText(asset.spec ? JSON.stringify(asset.spec, null, 2) : ""); setParsed(asset.spec);
    }
  }, [asset]);
  useEffect(() => {
    if (!text.trim()) { setParsed(null); setParseError(null); return; }
    const t = setTimeout(() => {
      try { setParsed(JSON.parse(text)); setParseError(null); } catch (e) { setParseError(String(e)); }
    }, 300);
    return () => clearTimeout(t);
  }, [text]);

  const save = useMutation({
    mutationFn: () => api.post<Media>("/admin/media", { slug, kind, title, alt, credit, spec: parsed }),
    onSuccess: (m) => { qc.invalidateQueries({ queryKey: ["admin", "media"] }); qc.invalidateQueries({ queryKey: ["manual"] }); if (isNew) nav(`/admin/media/${m.slug}`, { replace: true }); },
  });

  if (!isNew && list.isLoading) return <Loading />;
  if (!isNew && !asset) return <Empty title="Asset not found"><Link to="/admin/media">Back to media</Link></Empty>;
  const specEditable = kind === "diagram" || kind === "model3d";
  const previewAsset: Media | null = parsed || !specEditable
    ? { id: 0, slug: slug || "preview", kind, title: title || "Preview", mime: asset?.mime ?? null, spec: parsed, alt, credit, url: asset?.url ?? null }
    : null;

  return (
    <div className="grid gap-8 xl:grid-cols-2">
      <form className="min-w-0 space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Link to="/admin/media" className="text-sm">← Media</Link>
        <h2 className="font-serif text-2xl">{isNew ? "New diagram or model" : title}</h2>
        {isNew && (
          <Select label="Kind" value={kind} options={[{ value: "diagram", label: "SVG diagram" }, { value: "model3d", label: "3D model (built from shapes)" }]}
            onChange={(v) => { if (!v) return; setKind(v); const s = v === "diagram" ? diagramStarter : modelStarter; setText(JSON.stringify(s, null, 2)); }} />
        )}
        <Text label="Title" required value={title} onChange={(v) => { setTitle(v); if (isNew) setSlug(slugify(v)); }} />
        {isNew && <Text label="Slug" mono required value={slug} onChange={(v) => setSlug(slugify(v))} />}
        <Text label="Alt text" value={alt} onChange={setAlt} />
        <Text label="Credit" value={credit} onChange={setCredit} />
        {specEditable ? (
          <div>
            <label htmlFor="spec" className="label">Specification (JSON)</label>
            <textarea id="spec" spellCheck={false} className="input min-h-[460px] font-mono text-xs" value={text} onChange={(e) => setText(e.target.value)} />
            {parseError && <p role="alert" className="mt-1 text-sm text-danger">{parseError}</p>}
            <p className="mt-1 text-xs text-graphite">
              {kind === "diagram"
                ? "Elements need a layer and a shape. Give a part a component id to make it clickable. Sequences animate elements frame by frame with dx, dy, rotate, scale and opacity."
                : "Parts are boxes, cylinders or spheres. explode is the offset used in the exploded view."}
            </p>
          </div>
        ) : (
          <p className="text-sm text-graphite">This is an uploaded file. <Link to="/admin/media/upload">Upload a replacement</Link> with the same slug.</p>
        )}
        <Errors lines={save.error ? validationLines(save.error) : []} />
        {save.isSuccess && <p role="status" className="text-sm text-verified">Saved. Manuals using this asset show the change right away.</p>}
        <button className="btn-primary" disabled={save.isPending || !slug || Boolean(parseError)}>Save</button>
      </form>
      <aside className="min-w-0" aria-label="Preview">
        <div className="sticky top-20">
          <p className="mb-2 font-medium">Preview</p>
          {previewAsset ? (
            <AssetView key={text.length} asset={previewAsset} selectedComponent={selected} onSelectComponent={(c) => setSelected(c === selected ? null : c)} autoplay={false} />
          ) : <p className="text-sm text-graphite">Fix the JSON to see a preview.</p>}
          {selected && <p className="mt-2 font-mono text-xs">Selected component: {selected}</p>}
        </div>
      </aside>
    </div>
  );
}
