import { useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api, validationLines } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useDocumentTitle } from "@/lib/hooks";
import type { Contribution, ContributionKind, ManualCard, Page, ProductSummary } from "@/lib/types";

const kinds: { value: ContributionKind; label: string; hint: string }[] = [
  { value: "correction", label: "Correction", hint: "Say which step is wrong and what it should say. Add the source if you have one." },
  { value: "guide", label: "New guide", hint: "Describe the repair: hazards, tools, then each step in order, and how you checked it worked." },
  { value: "experience", label: "Repair story", hint: "What happened, what surprised you, and anything you'd do differently." },
  { value: "product_info", label: "Product information", hint: "Model numbers, specifications or part references. Please include where each value comes from." },
  { value: "report", label: "Problem report", hint: "What is wrong and where you saw it." },
];

export default function ContributeNewPage() {
  const { user, ready } = useAuth();
  const [sp] = useSearchParams();
  const [kind, setKind] = useState<ContributionKind>((kinds.find((k) => k.value === sp.get("kind"))?.value ?? "correction"));
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [manual, setManual] = useState(sp.get("manual") ?? "");
  const [product, setProduct] = useState(sp.get("product") ?? "");
  const [source, setSource] = useState("");
  useDocumentTitle("New contribution");
  const manuals = useQuery({ queryKey: ["manuals", "all-titles"], queryFn: () => api.get<Page<ManualCard>>("/manuals?sort=title&page_size=100") });
  const products = useQuery({ queryKey: ["products"], queryFn: () => api.get<ProductSummary[]>("/products") });
  const submit = useMutation({
    mutationFn: () =>
      api.post<Contribution>("/contributions", {
        kind, title, body, manual_slug: manual || null, product_slug: product || null, payload: source ? { source } : {},
      }),
  });

  if (!ready) return null;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(`/contribute/new?${sp.toString()}`)}`} replace />;
  if (submit.isSuccess)
    return (
      <div className="page max-w-2xl py-16">
        <h1 className="font-serif text-3xl">Thanks, it's with the moderators</h1>
        <p className="mt-2 text-graphite">You can follow its review status in your dashboard.</p>
        <div className="mt-6 flex gap-3"><Link className="btn-primary" to="/dashboard/contributions">My contributions</Link><Link className="btn-secondary" to="/">Homepage</Link></div>
      </div>
    );

  const errors = submit.error ? validationLines(submit.error) : [];
  return (
    <div className="page max-w-2xl py-10">
      <h1 className="font-serif text-3xl">New contribution</h1>
      <form className="mt-6 space-y-5" onSubmit={(e) => { e.preventDefault(); submit.mutate(); }}>
        <fieldset>
          <legend className="label">What are you sending?</legend>
          <div className="mt-1 flex flex-wrap gap-2">
            {kinds.map((k) => (
              <label key={k.value} className={`chip cursor-pointer ${kind === k.value ? "!border-ink !bg-ink !text-white" : ""}`}>
                <input type="radio" name="kind" value={k.value} className="sr-only" checked={kind === k.value} onChange={() => setKind(k.value)} />
                {k.label}
              </label>
            ))}
          </div>
          <p className="mt-2 text-sm text-graphite">{kinds.find((k) => k.value === kind)?.hint}</p>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="c-man" className="label">Manual (optional)</label>
            <select id="c-man" className="input" value={manual} onChange={(e) => setManual(e.target.value)}>
              <option value="">None</option>
              {manuals.data?.items.map((m) => <option key={m.slug} value={m.slug}>{m.title}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="c-prod" className="label">Product (optional)</label>
            <select id="c-prod" className="input" value={product} onChange={(e) => setProduct(e.target.value)}>
              <option value="">None</option>
              {products.data?.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="c-title" className="label">Title</label>
          <input id="c-title" className="input" required minLength={4} maxLength={240} value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div>
          <label htmlFor="c-body" className="label">Details</label>
          <textarea id="c-body" className="input min-h-[220px]" required minLength={10} value={body} onChange={(e) => setBody(e.target.value)} />
        </div>
        <div>
          <label htmlFor="c-src" className="label">Source (optional)</label>
          <input id="c-src" className="input" placeholder="Service manual page, maker's support article, datasheet" value={source} onChange={(e) => setSource(e.target.value)} />
        </div>
        {errors.length > 0 && <ul role="alert" className="rounded border border-danger/40 bg-danger-soft p-3 text-sm">{errors.map((e, i) => <li key={i}>{e}</li>)}</ul>}
        <button className="btn-primary" disabled={submit.isPending}>{submit.isPending ? "Sending" : "Send for review"}</button>
      </form>
    </div>
  );
}
