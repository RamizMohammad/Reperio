import { Link } from "react-router-dom";
import { BadgeCheck, CircleDashed, Users } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import { useDocumentTitle } from "@/lib/hooks";
import type { Contribution } from "@/lib/types";

function Prose({ children }: { children: React.ReactNode }) {
  return <div className="max-w-prose space-y-4 leading-relaxed [&_h2]:mt-10 [&_h2]:font-serif [&_h2]:text-2xl [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">{children}</div>;
}

export function SafetyPage() {
  useDocumentTitle("Safety");
  return (
    <div className="page py-10">
      <h1 className="font-serif text-3xl md:text-4xl">Repair safely</h1>
      <Prose>
        <p className="mt-4 text-lg text-graphite">Every manual lists its hazards first. Some work can hurt you or damage the item. Read this before you start any repair.</p>
        <h2>Isolate energy first</h2>
        <ul>
          <li>Unplug mains-powered items at the socket, not only at the power button.</li>
          <li>Disconnect or switch off internal batteries where the manual says so. Lithium cells can burn if punctured or shorted.</li>
          <li>Let hot parts cool. Let water and pressure drain out before opening anything that holds them.</li>
          <li>Secure vehicles: park on level ground, apply the parking brake and switch the engine off.</li>
        </ul>
        <h2>Work that needs a qualified person</h2>
        <p>Some manuals are marked “Qualified only”. These cover mains wiring, gas appliances, high-voltage parts such as microwave capacitors and TV power supplies, vehicle airbags and brakes, and pressurised systems. Reperio asks you to confirm you are qualified before showing those procedures. If you are not, stop and call a professional.</p>
        <h2>Protective equipment</h2>
        <p>Use what the manual lists: safety glasses, gloves, and an anti-static strap for circuit boards. Ventilate the room when working with solvents or battery leakage.</p>
        <h2>How much to trust a value</h2>
        <p>Torque figures, voltages, part numbers and compatibility are only shown as sourced when they come from a cited document. Values that could not be confirmed are marked <span className="chip !inline-flex">Requires verification</span>. Check those against the maker's service documentation before you rely on them.</p>
        <h2>Review status</h2>
        <ul>
          <li><strong>Technically verified</strong>: an administrator checked the manual against its sources.</li>
          <li><strong>Not yet reviewed</strong>: written with cited sources, but no reviewer has checked it yet.</li>
          <li><strong>Community contributed</strong>: written by a community member and accepted by a moderator.</li>
        </ul>
        <p>Reperio manuals are guidance, not a guarantee. You are responsible for deciding whether a repair is safe for you to do.</p>
      </Prose>
    </div>
  );
}

export function AboutPage() {
  useDocumentTitle("About");
  return (
    <div className="page py-10">
      <h1 className="font-serif text-3xl md:text-4xl">About Reperio</h1>
      <Prose>
        <p className="mt-4 text-lg text-graphite">Reperio is a library of interactive repair manuals. Its aim is that anyone can understand how an object is put together and how to fix it.</p>
        <h2>How manuals are written</h2>
        <p>Each manual is a structured document: hazards and safety checks, the tools and parts needed, numbered steps with diagrams, and tests to confirm the repair worked. Diagrams are drawn as vector graphics so they can highlight the exact part a step talks about and animate how it moves.</p>
        <h2>Sources come first</h2>
        <p>Technical values come from manufacturer documents and recognised repair references, and each manual lists them. Reperio never fills a gap with a guessed torque, voltage or part number. A missing value is shown as missing.</p>
        <h2>Built in the open</h2>
        <p>Corrections, repair notes and new guides come from people who fix things. Moderators review every contribution before it changes a manual. <Link to="/contribute">See how to contribute</Link>.</p>
      </Prose>
    </div>
  );
}

const kindLabel: Record<string, string> = { guide: "New guide", correction: "Correction", report: "Problem report", product_info: "Product information", experience: "Repair story" };

export function ContributePage() {
  useDocumentTitle("Contribute");
  const pub = useQuery({ queryKey: ["contributions", "public"], queryFn: () => api.get<Contribution[]>("/contributions/public") });
  const ways = [
    { kind: "correction", title: "Fix a mistake", text: "A step is wrong, unclear or out of date." },
    { kind: "guide", title: "Write a guide", text: "Describe a repair we don't cover yet. Editors turn it into a structured manual." },
    { kind: "experience", title: "Share how a repair went", text: "Tips, surprises and what you'd do differently." },
    { kind: "product_info", title: "Add product information", text: "Model numbers, specifications and part references, with a source." },
    { kind: "report", title: "Report a problem", text: "Something on the site is broken or unsafe." },
  ];
  return (
    <div className="page py-10">
      <h1 className="font-serif text-3xl md:text-4xl">Contribute</h1>
      <p className="mt-2 max-w-prose text-graphite">Every contribution goes to a moderator. Accepted guides are labelled “Community contributed” until an administrator verifies them against sources.</p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {ways.map((w) => (
          <li key={w.kind}>
            <Link to={`/contribute/new?kind=${w.kind}`} className="block h-full rounded border border-graphite-line bg-surface p-5 no-underline hover:border-ink">
              <span className="block font-serif text-lg">{w.title}</span>
              <span className="mt-1 block text-sm text-graphite">{w.text}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-12 grid gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section>
          <h2 className="font-serif text-2xl">How review works</h2>
          <ol className="mt-4 space-y-4">
            <li className="flex gap-3"><CircleDashed className="shrink-0 text-graphite" aria-hidden="true" /><span><strong>Submitted.</strong> Your contribution is visible to you and the moderators.</span></li>
            <li className="flex gap-3"><Users className="shrink-0 text-signal" aria-hidden="true" /><span><strong>Reviewed.</strong> A moderator accepts or declines it and can leave a note. Accepted guides become draft manuals.</span></li>
            <li className="flex gap-3"><BadgeCheck className="shrink-0 text-verified" aria-hidden="true" /><span><strong>Verified.</strong> An administrator checks the manual against its sources before it gets the verified badge.</span></li>
          </ol>
        </section>
        <section>
          <h2 className="font-serif text-2xl">Recently accepted</h2>
          {pub.data && pub.data.length > 0 ? (
            <ul className="mt-4 divide-y divide-graphite-line rounded border border-graphite-line bg-surface">
              {pub.data.slice(0, 8).map((c) => (
                <li key={c.id} className="p-4 text-sm">
                  <p className="eyebrow">{kindLabel[c.kind]}</p>
                  <p className="font-medium">{c.title}</p>
                  <p className="text-graphite">{c.author_name ?? "Contributor"} · {date(c.updated_at)}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-graphite">Nothing accepted yet.</p>
          )}
        </section>
      </div>
    </div>
  );
}

export function NotFoundPage() {
  useDocumentTitle("Not found");
  return (
    <div className="page py-20">
      <p className="eyebrow">404</p>
      <h1 className="mt-2 font-serif text-3xl">We couldn't find that page</h1>
      <p className="mt-2 text-graphite">It may have moved or been unpublished.</p>
      <div className="mt-6 flex gap-3"><Link to="/" className="btn-primary">Homepage</Link><Link to="/explore" className="btn-secondary">Explore manuals</Link></div>
    </div>
  );
}
