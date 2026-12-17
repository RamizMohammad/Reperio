import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { VerificationBadge } from "@/components/Badges";
import { Empty, ErrorState, Loading } from "@/components/States";
import { api, qs } from "@/lib/api";
import { date } from "@/lib/format";
import type { ManualCard } from "@/lib/types";

type Row = ManualCard & { latest_revision: number; published_revision: number | null };
const statuses = ["", "draft", "in_review", "published", "archived"];
const statusLabel: Record<string, string> = { "": "All", draft: "Draft", in_review: "In review", published: "Published", archived: "Archived" };

export default function AdminManuals() {
  const [sp, setSp] = useSearchParams();
  const status = sp.get("status") ?? "";
  const q = useQuery({ queryKey: ["admin", "manuals", status], queryFn: () => api.get<Row[]>(`/admin/manuals${qs({ status })}`) });
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {statuses.map((s) => (
          <button key={s} className={`chip ${status === s ? "!border-ink !bg-ink !text-white" : ""}`} aria-pressed={status === s} onClick={() => setSp(s ? { status: s } : {})}>{statusLabel[s]}</button>
        ))}
        <Link to="/admin/manuals/new" className="btn-primary ml-auto">New manual</Link>
      </div>
      {q.isLoading && <Loading />}
      {q.error && <ErrorState error={q.error} retry={() => q.refetch()} />}
      {q.data?.length === 0 && <div className="mt-6"><Empty title="No manuals here" /></div>}
      {q.data && q.data.length > 0 && (
        <div className="mt-6 overflow-x-auto rounded border border-graphite-line bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-graphite-line bg-paper text-xs uppercase text-graphite">
              <tr><th className="p-3">Title</th><th className="p-3">Status</th><th className="p-3">Review</th><th className="p-3">Revisions</th><th className="p-3">Updated</th></tr>
            </thead>
            <tbody className="divide-y divide-graphite-line">
              {q.data.map((m) => (
                <tr key={m.slug}>
                  <td className="p-3"><Link to={`/admin/manuals/${m.slug}`} className="font-medium">{m.title}</Link><span className="block font-mono text-xs text-graphite">{m.slug}</span></td>
                  <td className="p-3">{statusLabel[m.status] ?? m.status}</td>
                  <td className="p-3"><VerificationBadge value={m.verification} /></td>
                  <td className="p-3 font-mono text-xs">latest {m.latest_revision}{m.published_revision ? ` · live ${m.published_revision}` : ""}{m.published_revision && m.published_revision !== m.latest_revision ? " · unpublished changes" : ""}</td>
                  <td className="p-3 text-graphite">{date(m.updated_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
