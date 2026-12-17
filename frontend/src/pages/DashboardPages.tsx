import { useState } from "react";
import { Link, NavLink, Navigate, Outlet, useLocation } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { ManualCard, ManualGrid } from "@/components/ManualCard";
import { Empty, ErrorState, Loading } from "@/components/States";
import { api, validationLines } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { date, plural } from "@/lib/format";
import { useDocumentTitle } from "@/lib/hooks";
import type { Collection, Contribution, Dashboard, ManualCard as Card, Progress } from "@/lib/types";

const tabs = [
  { to: "/dashboard", label: "Overview", end: true },
  { to: "/dashboard/ongoing", label: "In progress" },
  { to: "/dashboard/completed", label: "Completed" },
  { to: "/dashboard/saved", label: "Saved" },
  { to: "/dashboard/history", label: "Recently viewed" },
  { to: "/dashboard/collections", label: "Collections" },
  { to: "/dashboard/contributions", label: "Contributions" },
  { to: "/dashboard/settings", label: "Settings" },
];

export function useDashboard() {
  const { user } = useAuth();
  return useQuery({ queryKey: ["dashboard", user?.id], queryFn: () => api.get<Dashboard>("/me/dashboard"), enabled: Boolean(user) });
}

export function DashboardLayout() {
  const { user, ready } = useAuth();
  const loc = useLocation();
  useDocumentTitle("Dashboard");
  if (!ready) return <Loading />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname)}`} replace />;
  return (
    <div className="page py-10">
      <h1 className="font-serif text-3xl">Hello, {user.display_name}</h1>
      <div className="mt-6 grid gap-8 lg:grid-cols-[200px_minmax(0,1fr)]">
        <nav aria-label="Dashboard" className="flex gap-1 overflow-x-auto lg:flex-col">
          {tabs.map((t) => (
            <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => `whitespace-nowrap rounded px-3 py-2 text-sm no-underline ${isActive ? "bg-ink text-white" : "text-ink hover:bg-surface"}`}>
              {t.label}
            </NavLink>
          ))}
        </nav>
        <div className="min-w-0"><Outlet /></div>
      </div>
    </div>
  );
}

function ProgressRow({ p }: { p: Progress }) {
  if (!p.manual) return null;
  const total = p.manual.step_count;
  const pct = total ? Math.round((p.completed_steps.length / total) * 100) : 0;
  return (
    <li className="flex flex-wrap items-center gap-4 p-4">
      <div className="min-w-0 flex-1">
        <Link to={`/m/${p.manual.slug}`} className="font-medium">{p.manual.title}</Link>
        <p className="text-sm text-graphite">
          {p.status === "completed" ? `Completed ${date(p.completed_at)}` : `${p.completed_steps.length} of ${total} steps · updated ${date(p.updated_at)}`}
        </p>
      </div>
      {p.status === "in_progress" && (
        <>
          <div className="h-1.5 w-28 overflow-hidden rounded-full bg-graphite-line" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progress">
            <div className="h-full bg-verified" style={{ width: `${pct}%` }} />
          </div>
          <Link to={`/m/${p.manual.slug}/step/${Math.min(p.current_step, total)}`} className="btn-secondary">Resume</Link>
        </>
      )}
    </li>
  );
}

function ProgressList({ items, empty }: { items: Progress[]; empty: string }) {
  if (!items.length) return <Empty title={empty}><Link to="/explore">Find a manual</Link></Empty>;
  return <ul className="divide-y divide-graphite-line rounded border border-graphite-line bg-surface">{items.map((p) => <ProgressRow key={p.manual_id} p={p} />)}</ul>;
}

function useDash() {
  const q = useDashboard();
  return { q, d: q.data, fallback: q.isLoading ? <Loading /> : q.error ? <ErrorState error={q.error} retry={() => q.refetch()} /> : null };
}

export function DashboardOverview() {
  const { d, fallback } = useDash();
  if (!d) return fallback;
  const stats = [
    { label: "In progress", value: d.ongoing.length, to: "/dashboard/ongoing" },
    { label: "Completed", value: d.completed.length, to: "/dashboard/completed" },
    { label: "Saved", value: d.saved.length, to: "/dashboard/saved" },
    { label: "Contributions", value: d.contribution_count, to: "/dashboard/contributions" },
  ];
  return (
    <div className="space-y-10">
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map((s) => (
          <li key={s.label}><Link to={s.to} className="block rounded border border-graphite-line bg-surface p-4 no-underline hover:border-ink"><span className="block font-serif text-3xl">{s.value}</span><span className="text-sm text-graphite">{s.label}</span></Link></li>
        ))}
      </ul>
      <section><h2 className="mb-3 font-serif text-xl">Continue where you left off</h2><ProgressList items={d.ongoing.slice(0, 5)} empty="No repairs in progress" /></section>
      {d.recent.length > 0 && <section><h2 className="mb-3 font-serif text-xl">Recently viewed</h2><ManualGrid manuals={d.recent.slice(0, 3).map((r) => r.manual)} compact /></section>}
    </div>
  );
}

export function DashboardOngoing() {
  const { d, fallback } = useDash();
  return d ? <ProgressList items={d.ongoing} empty="No repairs in progress" /> : fallback;
}
export function DashboardCompleted() {
  const { d, fallback } = useDash();
  return d ? <ProgressList items={d.completed} empty="No completed repairs yet" /> : fallback;
}
export function DashboardSaved() {
  const { d, fallback } = useDash();
  if (!d) return fallback;
  return d.saved.length ? <ManualGrid manuals={d.saved} /> : <Empty title="Nothing saved yet">Use Save on any manual to keep it here.</Empty>;
}
export function DashboardHistory() {
  const { d, fallback } = useDash();
  if (!d) return fallback;
  if (!d.recent.length) return <Empty title="No history yet" />;
  return (
    <ul className="divide-y divide-graphite-line rounded border border-graphite-line bg-surface">
      {d.recent.map((r) => (
        <li key={r.manual.slug} className="flex flex-wrap items-center justify-between gap-2 p-4">
          <Link to={`/m/${r.manual.slug}`} className="font-medium">{r.manual.title}</Link>
          <span className="text-sm text-graphite">{date(r.viewed_at)}</span>
        </li>
      ))}
    </ul>
  );
}

export function DashboardCollections() {
  const qc = useQueryClient();
  const cols = useQuery({ queryKey: ["collections"], queryFn: () => api.get<Collection[]>("/me/collections") });
  const dash = useDashboard();
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const inval = () => qc.invalidateQueries({ queryKey: ["collections"] });
  const create = useMutation({ mutationFn: () => api.post("/me/collections", { name, description: desc }), onSuccess: () => { setName(""); setDesc(""); inval(); } });
  const remove = useMutation({ mutationFn: (id: number) => api.del(`/me/collections/${id}`), onSuccess: inval });
  const add = useMutation({ mutationFn: ({ id, slug }: { id: number; slug: string }) => api.put(`/me/collections/${id}/manuals/${slug}`), onSuccess: inval });
  const drop = useMutation({ mutationFn: ({ id, slug }: { id: number; slug: string }) => api.del(`/me/collections/${id}/manuals/${slug}`), onSuccess: inval });
  const candidates: Card[] = dash.data ? [...dash.data.saved, ...dash.data.recent.map((r) => r.manual)].filter((m, i, a) => a.findIndex((x) => x.slug === m.slug) === i) : [];

  return (
    <div className="space-y-8">
      <form className="card grid gap-3 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
        <div><label htmlFor="col-name" className="label">New collection</label><input id="col-name" className="input" required maxLength={120} placeholder="Garage, kitchen, car" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div><label htmlFor="col-desc" className="label">Description</label><input id="col-desc" className="input" value={desc} onChange={(e) => setDesc(e.target.value)} /></div>
        <button className="btn-primary" disabled={create.isPending}>Create</button>
        {create.error && <p role="alert" className="text-sm text-danger sm:col-span-3">{validationLines(create.error).join(" ")}</p>}
      </form>
      {cols.isLoading && <Loading />}
      {cols.data?.length === 0 && <Empty title="No collections yet">Group manuals for a room, a vehicle or a project.</Empty>}
      {cols.data?.map((c) => (
        <section key={c.id} className="card p-4" aria-labelledby={`col-${c.id}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id={`col-${c.id}`} className="font-serif text-xl">{c.name}</h2>
              {c.description && <p className="text-sm text-graphite">{c.description}</p>}
              <p className="text-xs text-graphite">{plural(c.manuals.length, "manual")}</p>
            </div>
            <button className="btn-icon" aria-label={`Delete collection ${c.name}`} onClick={() => { if (window.confirm(`Delete the collection “${c.name}”? The manuals themselves stay.`)) remove.mutate(c.id); }}><Trash2 size={16} /></button>
          </div>
          {c.manuals.length > 0 && (
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {c.manuals.map((m) => (
                <li key={m.slug} className="relative">
                  <ManualCard manual={m} compact />
                  <button className="absolute right-2 top-2 z-10 rounded bg-surface px-2 py-0.5 text-xs text-graphite hover:text-danger" onClick={() => drop.mutate({ id: c.id, slug: m.slug })}>Remove</button>
                </li>
              ))}
            </ul>
          )}
          {candidates.filter((m) => !c.manuals.some((x) => x.slug === m.slug)).length > 0 && (
            <label className="mt-4 flex flex-wrap items-center gap-2 text-sm">
              Add a saved or recent manual
              <select className="input !w-auto" value="" onChange={(e) => e.target.value && add.mutate({ id: c.id, slug: e.target.value })}>
                <option value="">Choose</option>
                {candidates.filter((m) => !c.manuals.some((x) => x.slug === m.slug)).map((m) => <option key={m.slug} value={m.slug}>{m.title}</option>)}
              </select>
            </label>
          )}
        </section>
      ))}
    </div>
  );
}

const statusStyle: Record<Contribution["status"], string> = {
  submitted: "bg-paper text-graphite", in_review: "bg-signal-soft text-signal", approved: "bg-verified-soft text-verified", rejected: "bg-danger-soft text-danger",
};
const statusLabel: Record<Contribution["status"], string> = { submitted: "Submitted", in_review: "In review", approved: "Accepted", rejected: "Declined" };

export function DashboardContributions() {
  const q = useQuery({ queryKey: ["contributions", "mine"], queryFn: () => api.get<Contribution[]>("/contributions/mine") });
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorState error={q.error} retry={() => q.refetch()} />;
  return (
    <div className="space-y-4">
      <Link to="/contribute/new" className="btn-primary">New contribution</Link>
      {q.data?.length === 0 ? <Empty title="No contributions yet" /> : (
        <ul className="divide-y divide-graphite-line rounded border border-graphite-line bg-surface">
          {q.data?.map((c) => (
            <li key={c.id} className="p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium">{c.title}</p>
                <span className={`rounded-sm px-2 py-0.5 text-xs ${statusStyle[c.status]}`}>{statusLabel[c.status]}</span>
              </div>
              <p className="text-sm text-graphite">{date(c.created_at)}{c.manual_slug && <> · <Link to={`/m/${c.manual_slug}`}>{c.manual_slug}</Link></>}</p>
              {c.review_note && <p className="mt-2 rounded bg-paper p-2 text-sm"><span className="font-medium">Moderator: </span>{c.review_note}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function DashboardSettings() {
  const { user, refresh, logout } = useAuth();
  const [name, setName] = useState(user?.display_name ?? "");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: (body: Record<string, string>) => api.patch("/auth/me", body),
    onSuccess: async () => { await refresh(); setCurrent(""); setNext(""); setMsg("Saved."); },
  });
  return (
    <div className="max-w-md space-y-10">
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setMsg(null); save.mutate({ display_name: name }); }}>
        <h2 className="font-serif text-xl">Profile</h2>
        <p className="text-sm text-graphite">{user?.email}</p>
        <div><label htmlFor="s-name" className="label">Display name</label><input id="s-name" className="input" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></div>
        <button className="btn-primary" disabled={save.isPending}>Save profile</button>
      </form>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setMsg(null); save.mutate({ password: next, current_password: current }); }}>
        <h2 className="font-serif text-xl">Password</h2>
        <div><label htmlFor="s-cur" className="label">Current password</label><input id="s-cur" type="password" autoComplete="current-password" className="input" required value={current} onChange={(e) => setCurrent(e.target.value)} /></div>
        <div><label htmlFor="s-new" className="label">New password</label><input id="s-new" type="password" autoComplete="new-password" minLength={10} className="input" required value={next} onChange={(e) => setNext(e.target.value)} /></div>
        <button className="btn-primary" disabled={save.isPending}>Change password</button>
      </form>
      {msg && <p role="status" className="text-sm text-verified">{msg}</p>}
      {save.error && <p role="alert" className="text-sm text-danger">{validationLines(save.error).join(" ")}</p>}
      <button className="btn-secondary" onClick={logout}>Sign out</button>
    </div>
  );
}
