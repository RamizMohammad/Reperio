import { useState } from "react";
import { ShieldAlert, TriangleAlert } from "lucide-react";
import type { ManualContent, SafetyGate } from "@/lib/types";

const hazardLabel: Record<string, string> = {
  electrical: "Electrical", battery: "Battery", mechanical: "Mechanical", chemical: "Chemical",
  thermal: "Heat", pressure: "Pressure", vehicle: "Vehicle", other: "Other",
};

export function SafetySummary({ safety }: { safety: ManualContent["safety"] }) {
  if (!safety.hazards.length && !safety.warnings.length && !safety.ppe.length && !safety.isolation.length) return null;
  return (
    <section aria-labelledby="safety-h" className="rounded border border-caution/40 bg-caution-soft/60 p-5">
      <h2 id="safety-h" className="flex items-center gap-2 font-serif text-xl">
        <ShieldAlert size={20} className="text-caution" aria-hidden="true" /> Safety
      </h2>
      <div className="mt-3 grid gap-5 md:grid-cols-2">
        {safety.hazards.length > 0 && (
          <div>
            <p className="eyebrow">Hazards</p>
            <ul className="mt-2 space-y-2 text-sm">
              {safety.hazards.map((h, i) => (
                <li key={i}>
                  <span className="mr-2 rounded-sm bg-surface px-1.5 py-0.5 font-mono text-[11px] uppercase text-caution">{hazardLabel[h.type] ?? h.type}</span>
                  {h.text}
                </li>
              ))}
            </ul>
          </div>
        )}
        {safety.isolation.length > 0 && (
          <div>
            <p className="eyebrow">Make it safe first</p>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
              {safety.isolation.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          </div>
        )}
        {safety.ppe.length > 0 && (
          <div>
            <p className="eyebrow">Protective equipment</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
              {safety.ppe.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </div>
        )}
        {safety.warnings.length > 0 && (
          <div>
            <p className="eyebrow">Warnings</p>
            <ul className="mt-2 space-y-1 text-sm">
              {safety.warnings.map((s, i) => (
                <li key={i} className="flex gap-2">
                  <TriangleAlert size={14} className="mt-0.5 shrink-0 text-caution" aria-hidden="true" />
                  {s}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}

/** Blocks the procedure until each safety gate is acknowledged. Qualification gates block entirely for unqualified users. */
export function SafetyGates({ gates, acknowledged, onAccept }: { gates: SafetyGate[]; acknowledged: string[]; onAccept: (ids: string[]) => void }) {
  const pending = gates.filter((g) => !acknowledged.includes(g.id));
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  if (!pending.length) return null;
  const qualification = pending.some((g) => g.requires === "qualification");
  const ready = pending.every((g) => checked[g.id]);
  return (
    <section aria-labelledby="gates-h" className="rounded border-2 border-danger/50 bg-surface p-5">
      <h2 id="gates-h" className="flex items-center gap-2 font-serif text-xl text-danger">
        <TriangleAlert size={20} aria-hidden="true" /> Before you start
      </h2>
      <p className="mt-1 text-sm text-graphite">Confirm each point to open the step-by-step procedure.</p>
      <ul className="mt-4 space-y-3">
        {pending.map((g) => (
          <li key={g.id} className="rounded border border-graphite-line p-3">
            <label className="flex cursor-pointer gap-3">
              <input type="checkbox" className="mt-1 h-4 w-4" checked={Boolean(checked[g.id])} onChange={(e) => setChecked({ ...checked, [g.id]: e.target.checked })} />
              <span>
                <span className="block font-medium">{g.title}</span>
                <span className="block text-sm text-graphite">{g.text}</span>
                {g.requires === "qualification" && (
                  <span className="mt-1 block text-xs font-medium text-danger">Only for people qualified to do this work. If you are not, stop here and contact a professional.</span>
                )}
              </span>
            </label>
          </li>
        ))}
      </ul>
      <button className={qualification ? "btn-danger mt-4" : "btn-primary mt-4"} disabled={!ready} onClick={() => onAccept(pending.map((g) => g.id))}>
        {qualification ? "I am qualified. Continue" : "Confirm and continue"}
      </button>
    </section>
  );
}
