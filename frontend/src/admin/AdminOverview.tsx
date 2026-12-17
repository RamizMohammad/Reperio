import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ErrorState, Loading } from "@/components/States";
import { api } from "@/lib/api";

interface Overview {
  manuals: Record<string, number>; contributions: Record<string, number>;
  products: number; flows: number; assets: number; users: number;
}

export default function AdminOverview() {
  const q = useQuery({ queryKey: ["admin", "overview"], queryFn: () => api.get<Overview>("/admin/overview") });
  if (q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState error={q.error} retry={() => q.refetch()} />;
  const d = q.data;
  const tiles = [
    { label: "Published manuals", value: d.manuals.published ?? 0, to: "/admin/manuals?status=published" },
    { label: "Drafts", value: d.manuals.draft ?? 0, to: "/admin/manuals?status=draft" },
    { label: "In review", value: d.manuals.in_review ?? 0, to: "/admin/manuals?status=in_review" },
    { label: "Submissions waiting", value: (d.contributions.submitted ?? 0) + (d.contributions.in_review ?? 0), to: "/admin/submissions" },
    { label: "Products", value: d.products, to: "/admin/catalog" },
    { label: "Troubleshooting guides", value: d.flows, to: "/admin/flows" },
    { label: "Media assets", value: d.assets, to: "/admin/media" },
    { label: "Users", value: d.users, to: "/admin/users" },
  ];
  return (
    <div className="space-y-8">
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map((t) => (
          <li key={t.label}><Link to={t.to} className="block rounded border border-graphite-line bg-surface p-4 no-underline hover:border-ink"><span className="block font-serif text-3xl">{t.value}</span><span className="text-sm text-graphite">{t.label}</span></Link></li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-3">
        <Link to="/admin/manuals/new" className="btn-primary">New manual</Link>
        <Link to="/admin/media/new" className="btn-secondary">New diagram</Link>
        <Link to="/admin/flows/new" className="btn-secondary">New troubleshooting guide</Link>
      </div>
    </div>
  );
}
