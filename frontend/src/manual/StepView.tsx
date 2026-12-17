import { useState } from "react";
import { CheckCircle2, CircleAlert, Info, Lightbulb, Octagon, TriangleAlert } from "lucide-react";
import type { ManualDetail, RepairStep, StepWarning } from "@/lib/types";
import { AssetView } from "@/viewer/AssetView";
import { ToolList } from "./ToolsParts";
import { componentNames } from "./useManual";

const warnStyle: Record<StepWarning["level"], { cls: string; icon: typeof Info; label: string }> = {
  note: { cls: "border-signal/30 bg-signal-soft/60", icon: Info, label: "Note" },
  caution: { cls: "border-caution/40 bg-caution-soft", icon: TriangleAlert, label: "Caution" },
  danger: { cls: "border-danger/50 bg-danger-soft", icon: Octagon, label: "Danger" },
};

export function Warning({ w }: { w: StepWarning }) {
  const s = warnStyle[w.level];
  const I = s.icon;
  return (
    <div role={w.level === "danger" ? "alert" : undefined} className={`flex gap-3 rounded border p-3 text-sm ${s.cls}`}>
      <I size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
      <p>
        <span className="font-semibold">{s.label}: </span>
        {w.text}
      </p>
    </div>
  );
}

/** One procedure step: visual (with sequence player), instructions, tools, warnings, result and troubleshooting. */
export function StepView({ manual, step, index, autoplay = true }: { manual: ManualDetail; step: RepairStep; index: number; autoplay?: boolean }) {
  const visuals = [step.visual, ...step.extra_visuals].filter(Boolean) as NonNullable<RepairStep["visual"]>[];
  const [angle, setAngle] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const names = componentNames(manual);
  const current = visuals[angle];
  const asset = current ? manual.assets[current.asset] : undefined;
  const toolUses = manual.content.tools.filter((t) => step.tools.includes(t.tool));
  const dangerFirst = [...step.warnings].sort((a, b) => (a.level === "danger" ? -1 : b.level === "danger" ? 1 : 0));

  return (
    <article aria-labelledby={`step-${index}-h`} className="grid gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
      <div className="min-w-0">
        {asset && current ? (
          <>
            <AssetView
              key={`${index}-${angle}`}
              asset={asset}
              view={current.view}
              sequence={current.sequence}
              caption={current.caption}
              highlightComponents={step.highlighted_components}
              selectedComponent={selected}
              onSelectComponent={(c) => setSelected(c === selected ? null : c)}
              componentNames={names}
              autoplay={autoplay}
            />
            {visuals.length > 1 && (
              <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Alternative views">
                {visuals.map((v, i) => (
                  <button key={i} className={i === angle ? "btn-primary !py-1 text-sm" : "btn-secondary !py-1 text-sm"} aria-pressed={i === angle} onClick={() => setAngle(i)}>
                    {i === 0 ? "Main view" : manual.assets[v.asset]?.title ?? `View ${i + 1}`}
                  </button>
                ))}
              </div>
            )}
            {selected && names[selected] && (
              <p className="mt-3 rounded border border-graphite-line bg-surface p-3 text-sm">
                <span className="font-medium">{names[selected]}</span>
                {manual.product_components.find((c) => c.id === selected)?.description && (
                  <span className="text-graphite"> · {manual.product_components.find((c) => c.id === selected)?.description}</span>
                )}
              </p>
            )}
          </>
        ) : (
          <div className="blueprint-grid flex h-48 items-center justify-center rounded border border-graphite-line text-sm text-graphite">
            This step has no illustration.
          </div>
        )}
      </div>

      <div className="min-w-0 space-y-5">
        <header>
          <p className="eyebrow">Step {index + 1} of {manual.content.steps.length}</p>
          <h2 id={`step-${index}-h`} className="mt-1 font-serif text-2xl leading-tight md:text-3xl">{step.title}</h2>
          {step.objective && <p className="mt-2 text-graphite">{step.objective}</p>}
        </header>
        {dangerFirst.filter((w) => w.level === "danger").map((w, i) => <Warning key={`d${i}`} w={w} />)}
        <div className="space-y-3 leading-relaxed">
          {step.description.split(/\n{2,}/).map((p, i) => (
            <p key={i}>{p}</p>
          ))}
          {step.details && <p className="text-sm text-graphite">{step.details}</p>}
        </div>
        {step.highlighted_components.length > 0 && (
          <div>
            <p className="eyebrow">Parts involved</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {step.highlighted_components.map((c) => (
                <button key={c} className={`chip ${selected === c ? "!border-signal !bg-signal-soft" : ""}`} aria-pressed={selected === c} onClick={() => setSelected(selected === c ? null : c)}>
                  {names[c] ?? c}
                </button>
              ))}
            </div>
          </div>
        )}
        {toolUses.length > 0 && (
          <div>
            <p className="eyebrow">Tools for this step</p>
            <div className="mt-2"><ToolList uses={toolUses} tools={manual.tools} compact /></div>
          </div>
        )}
        {dangerFirst.filter((w) => w.level !== "danger").map((w, i) => <Warning key={`w${i}`} w={w} />)}
        {step.expected_result && (
          <div className="flex gap-3 rounded border border-verified/30 bg-verified-soft/60 p-3 text-sm">
            <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-verified" aria-hidden="true" />
            <p><span className="font-semibold">Expected result: </span>{step.expected_result}</p>
          </div>
        )}
        {step.verification && (
          <div className="flex gap-3 text-sm">
            <Lightbulb size={18} className="mt-0.5 shrink-0 text-signal" aria-hidden="true" />
            <p><span className="font-semibold">Check: </span>{step.verification}</p>
          </div>
        )}
        {step.troubleshooting.length > 0 && (
          <details className="rounded border border-graphite-line bg-surface p-3 text-sm">
            <summary className="flex cursor-pointer items-center gap-2 font-medium">
              <CircleAlert size={16} aria-hidden="true" /> If it doesn't go as expected
            </summary>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {step.troubleshooting.map((t, i) => <li key={i}>{t}</li>)}
            </ul>
          </details>
        )}
      </div>
    </article>
  );
}
