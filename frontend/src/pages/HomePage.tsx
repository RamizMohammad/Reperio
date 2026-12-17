import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ArrowRight, GitBranch, ListOrdered, ScanSearch, ShieldCheck } from "lucide-react";
import { Icon } from "@/components/Icon";
import { ManualGrid } from "@/components/ManualCard";
import { SearchBox } from "@/components/SearchBox";
import { ErrorState, Loading, SectionHeader } from "@/components/States";
import { api } from "@/lib/api";
import { date, plural } from "@/lib/format";
import { useDocumentTitle, useReducedMotion } from "@/lib/hooks";
import type { HomeData } from "@/lib/types";

const how = [
  { icon: ScanSearch, title: "Find your item", text: "Search by product, model number, error code or the symptom you can see." },
  { icon: ShieldCheck, title: "Make it safe", text: "Every manual starts with its hazards and the checks to do before you touch anything." },
  { icon: ListOrdered, title: "Follow each step", text: "Animated diagrams show where to look and what moves. Your progress is kept as you go." },
  { icon: GitBranch, title: "Check the result", text: "Finish with tests that confirm the repair worked, and what to do if it didn't." },
];

const contributionKind: Record<string, string> = {
  guide: "New guide", correction: "Correction", report: "Problem report", product_info: "Product info", experience: "Repair story",
};

export default function HomePage() {
  const q = useQuery({ queryKey: ["home"], queryFn: () => api.get<HomeData>("/home") });
  const reduced = useReducedMotion();
  useDocumentTitle("Everything has a repair manual");
  const d = q.data;

  return (
    <>
      <section className="blueprint-grid border-b border-graphite-line">
        <div className="page py-16 md:py-24">
          <motion.div initial={reduced ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="max-w-3xl">
            <p className="eyebrow">Interactive repair manuals</p>
            <h1 className="mt-3 font-serif text-4xl leading-tight md:text-6xl">Everything Has a Repair Manual.</h1>
            <p className="mt-4 max-w-prose text-lg text-graphite">
              Step-by-step procedures with animated diagrams for electronics, vehicles, appliances and machines. Each one cites its sources and says what still needs checking.
            </p>
            <div className="mt-8 max-w-2xl"><SearchBox size="lg" /></div>
            {d && (
              <p className="mt-4 text-sm text-graphite">
                {plural(d.stats.manuals, "manual")} · {plural(d.stats.products, "product")} · {plural(d.stats.flows, "troubleshooting guide")}
              </p>
            )}
          </motion.div>
        </div>
      </section>

      {q.isLoading && <Loading />}
      {q.error && <ErrorState error={q.error} retry={() => q.refetch()} />}
      {d && (
        <div className="page space-y-20 py-16">
          <section aria-labelledby="cat-h">
            <SectionHeader id="cat-h" title="Browse by category" action={<Link to="/explore">All manuals</Link>} />
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {d.categories.map((c) => (
                <li key={c.slug}>
                  <Link to={`/c/${c.slug}`} className="flex h-full flex-col gap-2 rounded border border-graphite-line bg-surface p-4 no-underline transition-colors hover:border-ink">
                    <Icon name={c.icon} size={22} />
                    <span className="font-medium">{c.name}</span>
                    <span className="text-xs text-graphite">{plural(c.manual_count, "manual")}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          {d.featured.length > 0 && (
            <section aria-labelledby="feat-h">
              <SectionHeader id="feat-h" title="Featured repairs" />
              <ManualGrid manuals={d.featured} />
            </section>
          )}

          <section aria-labelledby="prob-h">
            <SectionHeader id="prob-h" title="Common problems" action={<Link to="/troubleshoot">Troubleshooting guides</Link>} />
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {d.problems.map((p) => (
                <li key={p.slug}>
                  <Link to={`/problems/${p.slug}`} className="flex h-full gap-3 rounded border border-graphite-line bg-surface p-4 no-underline hover:border-ink">
                    <Icon name={p.icon} size={20} className="mt-0.5 shrink-0 text-graphite" />
                    <span>
                      <span className="block font-medium">{p.title}</span>
                      <span className="mt-1 block text-sm text-graphite line-clamp-2">{p.description}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="pop-h">
            <SectionHeader id="pop-h" title="Popular manuals" action={<Link to="/explore?sort=popular">See more</Link>} />
            <ManualGrid manuals={d.popular} />
          </section>

          <section aria-labelledby="how-h" className="rounded border border-graphite-line bg-surface p-6 md:p-10">
            <h2 id="how-h" className="font-serif text-2xl md:text-3xl">How a Reperio manual works</h2>
            <ol className="mt-8 grid gap-8 md:grid-cols-4">
              {how.map((h, i) => (
                <li key={h.title}>
                  <span className="flex h-10 w-10 items-center justify-center rounded bg-blueprint"><h.icon size={20} aria-hidden="true" /></span>
                  <p className="mt-3 font-mono text-xs text-graphite">0{i + 1}</p>
                  <p className="font-medium">{h.title}</p>
                  <p className="mt-1 text-sm text-graphite">{h.text}</p>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="recent-h">
            <SectionHeader id="recent-h" title="Recently updated" action={<Link to="/explore?sort=recent">See more</Link>} />
            <ManualGrid manuals={d.recent} compact />
          </section>

          <section aria-labelledby="comm-h" className="grid gap-8 md:grid-cols-2">
            <div>
              <h2 id="comm-h" className="font-serif text-2xl">From the community</h2>
              <p className="mt-2 text-graphite">People who fix things send corrections, repair notes and new guides. Moderators review each one before it is published.</p>
              <div className="mt-4 flex gap-3">
                <Link to="/contribute" className="btn-primary">How to contribute <ArrowRight size={16} aria-hidden="true" /></Link>
              </div>
            </div>
            {d.community.length > 0 ? (
              <ul className="divide-y divide-graphite-line rounded border border-graphite-line bg-surface">
                {d.community.map((c) => (
                  <li key={c.id} className="p-4 text-sm">
                    <p className="eyebrow">{contributionKind[c.kind] ?? c.kind}</p>
                    <p className="mt-1 font-medium">{c.title}</p>
                    <p className="text-graphite">{c.author} · {date(c.updated_at)}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="rounded border border-dashed border-graphite-line p-6 text-sm text-graphite">
                No approved contributions yet. <Link to="/contribute/new">Be the first to send one.</Link>
              </div>
            )}
          </section>
        </div>
      )}
    </>
  );
}
