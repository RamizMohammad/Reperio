import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { LogOut, Menu, User as UserIcon, X } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { SearchBox } from "./SearchBox";

const nav = [
  { to: "/explore", label: "Explore" },
  { to: "/troubleshoot", label: "Troubleshoot" },
  { to: "/safety", label: "Safety" },
  { to: "/contribute", label: "Contribute" },
];

function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 no-underline" aria-label="Reperio home">
      <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden="true">
        <rect width="32" height="32" rx="6" fill="#111827" />
        <path d="M9 23V9h8a4 4 0 0 1 0 8h-8m7 0 6 6" fill="none" stroke="#F6F5F1" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="font-serif text-xl">Reperio</span>
    </Link>
  );
}

export function Layout() {
  const { user, logout, isEditor } = useAuth();
  const [menu, setMenu] = useState(false);
  const loc = useLocation();
  useEffect(() => {
    setMenu(false);
    window.scrollTo({ top: 0 });
  }, [loc.pathname]);
  const isHome = loc.pathname === "/";

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-surface focus:px-3 focus:py-2">
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b border-graphite-line bg-paper/95 backdrop-blur">
        <div className="page flex h-16 items-center gap-4">
          <Logo />
          <nav aria-label="Main" className="ml-4 hidden items-center gap-1 md:flex">
            {nav.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                className={({ isActive }) =>
                  `rounded px-3 py-2 text-sm no-underline ${isActive ? "bg-surface font-medium text-ink ring-1 ring-graphite-line" : "text-graphite hover:text-ink"}`
                }
              >
                {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto hidden w-72 lg:block">{!isHome && <SearchBox />}</div>
          <div className="ml-auto hidden items-center gap-2 md:flex lg:ml-0">
            {user ? (
              <>
                {isEditor && (
                  <Link to="/admin" className="btn-secondary">
                    Admin
                  </Link>
                )}
                <Link to="/dashboard" className="btn-secondary">
                  <UserIcon size={16} aria-hidden="true" /> {user.display_name}
                </Link>
                <button className="btn-icon" onClick={logout} aria-label="Sign out" title="Sign out">
                  <LogOut size={16} />
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn-secondary">
                  Sign in
                </Link>
                <Link to="/register" className="btn-primary">
                  Create account
                </Link>
              </>
            )}
          </div>
          <button className="btn-icon ml-auto md:hidden" aria-expanded={menu} aria-label={menu ? "Close menu" : "Open menu"} onClick={() => setMenu(!menu)}>
            {menu ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
        {menu && (
          <div className="border-t border-graphite-line bg-paper md:hidden">
            <div className="page space-y-3 py-4">
              <SearchBox />
              <nav aria-label="Mobile" className="flex flex-col">
                {nav.map((n) => (
                  <NavLink key={n.to} to={n.to} className="py-2 no-underline">
                    {n.label}
                  </NavLink>
                ))}
                {user ? (
                  <>
                    <NavLink to="/dashboard" className="py-2 no-underline">
                      My dashboard
                    </NavLink>
                    {isEditor && (
                      <NavLink to="/admin" className="py-2 no-underline">
                        Admin
                      </NavLink>
                    )}
                    <button className="py-2 text-left" onClick={logout}>
                      Sign out
                    </button>
                  </>
                ) : (
                  <>
                    <NavLink to="/login" className="py-2 no-underline">
                      Sign in
                    </NavLink>
                    <NavLink to="/register" className="py-2 no-underline">
                      Create account
                    </NavLink>
                  </>
                )}
              </nav>
            </div>
          </div>
        )}
      </header>
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

function Footer() {
  return (
    <footer className="mt-24 border-t border-graphite-line bg-surface">
      <div className="page grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-graphite">
            Interactive repair manuals: animated diagrams, safety checks and step-by-step procedures, with every
            specification tied to a source.
          </p>
        </div>
        <FooterCol
          title="Browse"
          links={[
            ["/explore", "All manuals"],
            ["/troubleshoot", "Troubleshooting"],
            ["/search", "Search"],
          ]}
        />
        <FooterCol
          title="Community"
          links={[
            ["/contribute", "Contribute a guide"],
            ["/contribute/new?kind=correction", "Report a correction"],
            ["/dashboard", "Your dashboard"],
          ]}
        />
        <FooterCol
          title="About"
          links={[
            ["/about", "How Reperio works"],
            ["/safety", "Safety principles"],
            ["/api/docs", "API documentation"],
          ]}
        />
      </div>
      <div className="border-t border-graphite-line">
        <p className="page py-4 text-xs text-graphite">
          Repairs carry risk. Follow the safety steps in each manual, and stop and consult a qualified professional
          whenever a manual tells you to.
        </p>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <p className="eyebrow">{title}</p>
      <ul className="mt-3 space-y-2 text-sm">
        {links.map(([to, label]) => (
          <li key={to}>
            {to.startsWith("/api") ? (
              <a href={to} className="text-graphite hover:text-ink">
                {label}
              </a>
            ) : (
              <Link to={to} className="text-graphite hover:text-ink">
                {label}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
