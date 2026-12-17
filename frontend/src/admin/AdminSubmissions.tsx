import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Empty, Loading } from "@/components/States";
import { api, validationLines } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { date } from "@/lib/format";
import type { Contribution, User } from "@/lib/types";
import { Errors } from "./fields";

const kindLabel: Record<string, string> = { guide: "New guide", correction: "Correction", report: "Problem report", product_info: "Product information", experience: "Repair story" };
const statuses = ["submitted", "in_review", "approved", "rejected", ""];
const statusLabel: Record<string, string> = { submitted: "New", in_review: "In review", approved: "Accepted", rejected: "Declined", "": "All" };

function Item({ c }: { c: Contribution }) {
  const qc = useQueryClient();
  const nav = useNavigate();
  const [note, setNote] = useState(c.review_note);
  const review = useMutation({ mutationFn: (status: string) => api.post(`/admin/contributions/${c.id}/review`, { status, review_note: note }), onSuccess: () => qc.invalidateQueries({ queryKey: ["admin"] }) });
  const draft = useMutation({ mutationFn: () => api.post<{ slug: string }>(`/admin/contributions/${c.id}/draft-manual`), onSuccess: (r) => nav(`/admin/manuals/${r.slug}`) });
  const structured = Boolean((c.payload as { content?: unknown }).content);
  const source = (c.payload as { source?: string }).source;
  return (
    <li className="card p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="eyebrow">{kindLabel[c.kind]}</span>
        <span className="chip">{statusLabel[c.status]}</span>
        <span className="ml-auto text-xs text-graphite">{c.author_name ?? "Unknown"} · {date(c.created_at)}</span>
      </div>
      <h3 className="mt-2 font-medium">{c.title}</h3>
      <p className="mt-1 text-sm text-graphite">
        {c.manual_slug && <>Manual: <Link to={`/m/${c.manual_slug}`}>{c.manual_slug}</Link> · <Link to={`/admin/manuals/${c.manual_slug}`}>edit</Link> </>}
        {c.product_slug && <>Product: <Link to={`/p/${c.product_slug}`}>{c.product_slug}</Link></>}
      </p>
      <p className="mt-3 whitespace-pre-wrap rounded bg-paper p-3 text-sm">{c.body}</p>
      {source && <p className="mt-2 text-sm"><span className="font-medium">Source given: </span>{source}</p>}
      <label className="mt-3 block"><span className="label">Note to the contributor</span><textarea className="input" rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></label>
      <Errors lines={[...(review.error ? validationLines(review.error) : []), ...(draft.error ? validationLines(draft.error) : [])]} />
      <div className="mt-3 flex flex-wrap gap-2">
        {c.status !== "in_review" && <button className="btn-secondary" onClick={() => review.mutate("in_review")}>Mark in review</button>}
        {c.status !== "approved" && <button className="btn-primary" onClick={() => review.mutate("approved")}>Accept</button>}
        {c.status !== "rejected" && <button className="btn-secondary" onClick={() => review.mutate("rejected")}>Decline</button>}
        {c.status === "approved" && c.kind === "guide" && (structured
          ? <button className="btn-secondary" onClick={() => draft.mutate()}>Create draft manual</button>
          : <Link className="btn-secondary" to={`/admin/manuals/new?from=${c.id}`}>Start a manual from this</Link>)}
      </div>
    </li>
  );
}

export function AdminSubmissions() {
  const [status, setStatus] = useState("submitted");
  const q = useQuery({ queryKey: ["admin", "contributions", status], queryFn: () => api.get<Contribution[]>(`/admin/contributions${status ? `?status=${status}` : ""}`) });
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {statuses.map((s) => <button key={s} className={`chip ${status === s ? "!border-ink !bg-ink !text-white" : ""}`} aria-pressed={status === s} onClick={() => setStatus(s)}>{statusLabel[s]}</button>)}
      </div>
      {q.isLoading && <Loading />}
      {q.data?.length === 0 && <div className="mt-6"><Empty title="Nothing here" /></div>}
      <ul className="mt-6 space-y-4">{q.data?.map((c) => <Item key={c.id} c={c} />)}</ul>
    </div>
  );
}

export function AdminUsers() {
  const { user: me, isAdmin } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin", "users"], queryFn: () => api.get<User[]>("/admin/users"), enabled: isAdmin });
  const role = useMutation({ mutationFn: ({ id, r }: { id: number; r: string }) => api.post(`/admin/users/${id}/role`, { role: r }), onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "users"] }) });
  if (!isAdmin) return <Empty title="Administrators only" />;
  if (q.isLoading) return <Loading />;
  return (
    <div className="overflow-x-auto rounded border border-graphite-line bg-surface">
      <Errors lines={role.error ? validationLines(role.error) : []} />
      <table className="w-full text-left text-sm">
        <thead className="border-b border-graphite-line bg-paper text-xs uppercase text-graphite"><tr><th className="p-3">Name</th><th className="p-3">Email</th><th className="p-3">Role</th></tr></thead>
        <tbody className="divide-y divide-graphite-line">
          {q.data?.map((u) => (
            <tr key={u.id}>
              <td className="p-3">{u.display_name}</td>
              <td className="p-3 font-mono text-xs">{u.email}</td>
              <td className="p-3">
                <select aria-label={`Role for ${u.display_name}`} className="input !w-auto" value={u.role} disabled={u.id === me?.id} onChange={(e) => role.mutate({ id: u.id, r: e.target.value })}>
                  <option value="user">User</option><option value="editor">Editor</option><option value="admin">Admin</option>
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
