import { useId } from "react";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";

export function Text({ label, value, onChange, required, multiline, rows = 3, placeholder, mono }: {
  label: string; value: string; onChange: (v: string) => void; required?: boolean; multiline?: boolean; rows?: number; placeholder?: string; mono?: boolean;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="label">{label}{required && <span className="text-danger"> *</span>}</label>
      {multiline ? (
        <textarea id={id} className={`input ${mono ? "font-mono text-xs" : ""}`} rows={rows} value={value} required={required} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input id={id} className={`input ${mono ? "font-mono" : ""}`} value={value} required={required} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  );
}

export function Num({ label, value, onChange, min = 0 }: { label: string; value: number; onChange: (v: number) => void; min?: number }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <input id={id} type="number" min={min} className="input" value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

export function Select<T extends string>({ label, value, options, onChange, allowEmpty }: {
  label: string; value: T | "" | null | undefined; options: { value: T; label: string }[]; onChange: (v: T | "") => void; allowEmpty?: string;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <select id={id} className="input" value={value ?? ""} onChange={(e) => onChange(e.target.value as T | "")}>
        {allowEmpty !== undefined && <option value="">{allowEmpty}</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

/** Editable list of strings, one per row. */
export function StringList({ label, items, onChange, placeholder }: { label: string; items: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  return (
    <fieldset>
      <legend className="label">{label}</legend>
      <ul className="space-y-2">
        {items.map((it, i) => (
          <li key={i} className="flex gap-2">
            <input className="input" aria-label={`${label} ${i + 1}`} value={it} placeholder={placeholder} onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))} />
            <button type="button" className="btn-icon shrink-0" aria-label={`Remove ${label} ${i + 1}`} onClick={() => onChange(items.filter((_, j) => j !== i))}><X size={14} /></button>
          </li>
        ))}
      </ul>
      <button type="button" className="mt-2 inline-flex items-center gap-1 text-sm text-signal" onClick={() => onChange([...items, ""])}><Plus size={14} aria-hidden="true" /> Add</button>
    </fieldset>
  );
}

/** Generic repeatable group with add/remove/reorder. */
export function Repeater<T>({ label, items, onChange, make, render, itemLabel }: {
  label: string; items: T[]; onChange: (v: T[]) => void; make: () => T;
  render: (item: T, set: (v: T) => void, i: number) => React.ReactNode; itemLabel?: (item: T, i: number) => string;
}) {
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const n = [...items];
    [n[i], n[j]] = [n[j], n[i]];
    onChange(n);
  };
  return (
    <fieldset>
      <legend className="label">{label}</legend>
      <ol className="space-y-3">
        {items.map((it, i) => (
          <li key={i} className="rounded border border-graphite-line bg-paper p-3">
            <div className="mb-2 flex items-center gap-1">
              <span className="mr-auto font-mono text-xs text-graphite">{itemLabel ? itemLabel(it, i) : `#${i + 1}`}</span>
              <button type="button" className="btn-icon !h-7 !w-7" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={14} /></button>
              <button type="button" className="btn-icon !h-7 !w-7" aria-label="Move down" disabled={i === items.length - 1} onClick={() => move(i, 1)}><ArrowDown size={14} /></button>
              <button type="button" className="btn-icon !h-7 !w-7" aria-label="Remove" onClick={() => onChange(items.filter((_, j) => j !== i))}><X size={14} /></button>
            </div>
            <div className="space-y-3">{render(it, (v) => onChange(items.map((x, j) => (j === i ? v : x))), i)}</div>
          </li>
        ))}
      </ol>
      <button type="button" className="mt-2 inline-flex items-center gap-1 text-sm text-signal" onClick={() => onChange([...items, make()])}><Plus size={14} aria-hidden="true" /> Add</button>
    </fieldset>
  );
}

export function Checks({ label, options, value, onChange }: { label: string; options: { value: string; label: string }[]; value: string[]; onChange: (v: string[]) => void }) {
  if (!options.length) return null;
  return (
    <fieldset>
      <legend className="label">{label}</legend>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {options.map((o) => (
          <label key={o.value} className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4" checked={value.includes(o.value)} onChange={(e) => onChange(e.target.checked ? [...value, o.value] : value.filter((x) => x !== o.value))} />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Errors({ lines }: { lines: string[] }) {
  if (!lines.length) return null;
  return (
    <ul role="alert" className="max-h-48 space-y-1 overflow-auto rounded border border-danger/40 bg-danger-soft p-3 font-mono text-xs">
      {lines.map((l, i) => <li key={i}>{l}</li>)}
    </ul>
  );
}

export const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").slice(0, 120);
