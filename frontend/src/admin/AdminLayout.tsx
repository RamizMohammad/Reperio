import { NavLink, Navigate, Outlet, useLocation } from "react-router-dom";
import { Loading } from "@/components/States";
import { useAuth } from "@/lib/auth";
import { useDocumentTitle } from "@/lib/hooks";

const items = [
  { to: "/admin", label: "Overview", end: true },
  { to: "/admin/manuals", label: "Manuals" },
  { to: "/admin/catalog", label: "Catalog" },
  { to: "/admin/media", label: "Media and diagrams" },
  { to: "/admin/flows", label: "Troubleshooting" },
  { to: "/admin/submissions", label: "Submissions" },
];

export default function AdminLayout() {
  const { user, ready, isEditor, isAdmin } = useAuth();
  const loc = useLocation();
  useDocumentTitle("Admin");
  if (!ready) return <Loading />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname)}`} replace />;
  if (!isEditor)
    return (
      <div className="page py-16">
        <h1 className="font-serif text-3xl">Editors only</h1>
        <p className="mt-2 text-graphite">Your account doesn't have editor access. An administrator can grant it.</p>
      </div>
    );
  return (
    <div className="page py-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="font-serif text-2xl">Content management</h1>
        <span className="font-mono text-xs uppercase text-graphite">{user.role}</span>
      </div>
      <nav aria-label="Admin" className="mt-4 flex gap-1 overflow-x-auto border-b border-graphite-line">
        {[...items, ...(isAdmin ? [{ to: "/admin/users", label: "Users", end: false }] : [])].map((i) => (
          <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => `-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm no-underline ${isActive ? "border-ink text-ink" : "border-transparent text-graphite hover:text-ink"}`}>
            {i.label}
          </NavLink>
        ))}
      </nav>
      <div className="mt-6"><Outlet /></div>
    </div>
  );
}
