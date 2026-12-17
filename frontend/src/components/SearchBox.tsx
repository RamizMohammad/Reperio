import { useEffect, useId, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Search } from "lucide-react";
import { api } from "@/lib/api";
import { groupLabel } from "@/lib/format";
import { useDebounced } from "@/lib/hooks";
import type { SearchHit } from "@/lib/types";

/** Universal search with autocomplete (combobox pattern, keyboard accessible). */
export function SearchBox({ size = "md", autoFocus = false, initial = "" }: { size?: "md" | "lg"; autoFocus?: boolean; initial?: string }) {
  const [q, setQ] = useState(initial);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const debounced = useDebounced(q.trim(), 180);
  const navigate = useNavigate();
  const listId = useId();
  const wrap = useRef<HTMLDivElement>(null);

  const { data: hits = [] } = useQuery({
    queryKey: ["suggest", debounced],
    queryFn: () => api.get<SearchHit[]>("/search/suggest", { q: debounced }),
    enabled: debounced.length >= 2,
    staleTime: 60_000,
  });

  useEffect(() => setQ(initial), [initial]);
  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const go = (url: string) => {
    setOpen(false);
    navigate(url);
  };
  const submit = () => {
    if (active >= 0 && hits[active]) return go(hits[active].url);
    if (q.trim()) go(`/search?q=${encodeURIComponent(q.trim())}`);
  };

  const big = size === "lg";
  const showList = open && debounced.length >= 2 && hits.length > 0;
  return (
    <div ref={wrap} className="relative w-full">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label htmlFor={`${listId}-input`} className="sr-only">
          Search manuals, products, models, error codes or symptoms
        </label>
        <div className="relative">
          <Search className={`pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-graphite ${big ? "h-5 w-5" : "h-4 w-4"}`} aria-hidden="true" />
          <input
            id={`${listId}-input`}
            className={`input ${big ? "py-4 pl-11 pr-28 text-base shadow-sm" : "pl-9"}`}
            placeholder={big ? "Search a product, model, error code or symptom…" : "Search manuals"}
            value={q}
            autoFocus={autoFocus}
            autoComplete="off"
            role="combobox"
            aria-expanded={showList}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(true);
              setActive(-1);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, hits.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, -1));
              } else if (e.key === "Escape") setOpen(false);
            }}
          />
          {big && (
            <button type="submit" className="btn-primary absolute right-2 top-1/2 -translate-y-1/2">
              Search
            </button>
          )}
        </div>
      </form>
      {showList && (
        <ul id={listId} role="listbox" className="absolute z-30 mt-1 max-h-96 w-full overflow-auto rounded border border-graphite-line bg-surface py-1 shadow-lg">
          {hits.map((h, i) => (
            <li
              key={`${h.kind}-${h.slug}`}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              className={`cursor-pointer px-3 py-2 text-sm ${i === active ? "bg-blueprint" : "hover:bg-paper"}`}
              onMouseDown={(e) => {
                e.preventDefault();
                go(h.url);
              }}
              onMouseEnter={() => setActive(i)}
            >
              <span className="block font-medium">{h.title}</span>
              <span className="block text-xs text-graphite">
                {groupLabel[h.kind] ?? h.kind}
                {h.subtitle && <> · {h.subtitle}</>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
