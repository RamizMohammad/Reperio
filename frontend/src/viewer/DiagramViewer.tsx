import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Layers, Maximize2, Pause, Play, RotateCcw, Tag, ZoomIn, ZoomOut, Boxes } from "lucide-react";
import { useReducedMotion } from "@/lib/hooks";
import type { DiagramElement, DiagramSpec } from "@/lib/types";
import { centre, easeInOut, IDENTITY, lerpState, parseViewBox, reactAttrs, toState, transformAttr, type TState } from "./geometry";

const ROLE_STYLE: Record<DiagramElement["role"], { fill: string; stroke: string; strokeWidth: number; dash?: string }> = {
  body: { fill: "#F3F4F6", stroke: "#4B5563", strokeWidth: 2 },
  part: { fill: "#FFFFFF", stroke: "#111827", strokeWidth: 2 },
  fastener: { fill: "#9CA3AF", stroke: "#111827", strokeWidth: 1.5 },
  fluid: { fill: "none", stroke: "#1D4ED8", strokeWidth: 5 },
  hazard: { fill: "#FEE2E2", stroke: "#B91C1C", strokeWidth: 2, dash: "5 3" },
  annotation: { fill: "none", stroke: "#1D4ED8", strokeWidth: 1.5, dash: "4 3" },
  detail: { fill: "none", stroke: "#9CA3AF", strokeWidth: 1.5 },
  ghost: { fill: "none", stroke: "#9CA3AF", strokeWidth: 1.5, dash: "6 4" },
};

function isOpen(el: DiagramElement) {
  if (el.shape === "line" || el.shape === "polyline") return true;
  if (el.shape === "path") return !/z\s*$/i.test(String(el.attrs.d ?? "")) || ["fluid", "detail", "annotation", "ghost"].includes(el.role);
  return false;
}

export interface DiagramViewerProps {
  spec: DiagramSpec;
  title: string;
  view?: string | null;
  sequence?: string | null;
  highlightComponents?: string[];
  selectedComponent?: string | null;
  onSelectComponent?: (component: string) => void;
  autoplay?: boolean;
  height?: number;
  componentNames?: Record<string, string>;
}

export function DiagramViewer({
  spec, title, view: initialView, sequence: sequenceId, highlightComponents = [], selectedComponent,
  onSelectComponent, autoplay = true, height = 420, componentNames = {},
}: DiagramViewerProps) {
  const reduced = useReducedMotion();
  const base = useMemo(() => parseViewBox(spec.viewBox), [spec.viewBox]);
  const [vb, setVb] = useState(base);
  const [viewId, setViewId] = useState<string | null>(initialView ?? null);
  const [layerOn, setLayerOn] = useState<Record<string, boolean>>({});
  const [labels, setLabels] = useState(true);
  const [exploded, setExploded] = useState(false);
  const [showLayers, setShowLayers] = useState(false);
  const [hoverId, setHoverId] = useState<string | null>(null);

  const sequence = spec.sequences.find((s) => s.id === sequenceId) ?? null;
  const [frameIdx, setFrameIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const states = useRef<Record<string, TState>>({});
  const [, force] = useState(0);
  const raf = useRef<number | null>(null);

  // Reset when the diagram, view or sequence changes (e.g. moving between steps).
  useEffect(() => {
    setVb(base);
    setViewId(initialView ?? null);
    setFrameIdx(0);
    setExploded(false);
    states.current = {};
    setPlaying(Boolean(sequence) && autoplay && !reduced);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spec, initialView, sequenceId]);

  const view = spec.views.find((v) => v.id === viewId) ?? null;
  const layerVisible = useCallback(
    (layer: string) => {
      if (layer in layerOn) return layerOn[layer];
      if (view) return view.layers.includes(layer);
      return spec.layers.find((l) => l.id === layer)?.visible ?? true;
    },
    [layerOn, view, spec.layers],
  );

  const frame = sequence?.frames[frameIdx] ?? null;

  // Tween every element from its current state to the frame's target state.
  useEffect(() => {
    if (raf.current) cancelAnimationFrame(raf.current);
    const targets: Record<string, TState> = {};
    for (const el of spec.elements) targets[el.id] = frame ? toState(frame.transforms[el.id]) : IDENTITY;
    const from: Record<string, TState> = {};
    for (const el of spec.elements) from[el.id] = states.current[el.id] ?? IDENTITY;
    if (reduced || !frame) {
      states.current = targets;
      force((n) => n + 1);
      return;
    }
    const dur = Math.min(900, Math.max(250, frame.duration * 1000 * 0.6));
    const t0 = performance.now();
    const tick = (now: number) => {
      const k = easeInOut(Math.min(1, (now - t0) / dur));
      const next: Record<string, TState> = {};
      for (const id in targets) next[id] = lerpState(from[id], targets[id], k);
      states.current = next;
      force((n) => n + 1);
      if (k < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, [frame, spec.elements, reduced]);

  // Auto-advance while playing.
  useEffect(() => {
    if (!playing || !sequence || !frame) return;
    const t = setTimeout(() => {
      if (frameIdx < sequence.frames.length - 1) setFrameIdx(frameIdx + 1);
      else if (sequence.loop) setFrameIdx(0);
      else setPlaying(false);
    }, frame.duration * 1000);
    return () => clearTimeout(t);
  }, [playing, frameIdx, sequence, frame]);

  // ------------------------------------------------------------------ zoom & pan
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ x: number; y: number; vb: typeof vb } | null>(null);
  const zoom = (factor: number, cx?: number, cy?: number) => {
    setVb(([x, y, w, h]) => {
      const nw = Math.min(base[2] * 1.5, Math.max(base[2] / 6, w * factor));
      const nh = (nw / w) * h;
      const px = cx ?? x + w / 2;
      const py = cy ?? y + h / 2;
      return [px - ((px - x) * nw) / w, py - ((py - y) * nh) / h, nw, nh];
    });
  };
  const toSvg = (clientX: number, clientY: number) => {
    const r = svgRef.current!.getBoundingClientRect();
    const [x, y, w, h] = vb;
    const s = Math.max(w / r.width, h / r.height);
    const offX = (r.width * s - w) / 2;
    const offY = (r.height * s - h) / 2;
    return [x - offX + (clientX - r.left) * s, y - offY + (clientY - r.top) * s];
  };
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return; // plain wheel scrolls the page
      e.preventDefault();
      const [px, py] = toSvg(e.clientX, e.clientY);
      zoom(e.deltaY > 0 ? 1.15 : 1 / 1.15, px, py);
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  });
  const zoomed = vb[2] < base[2] - 0.5;

  // ------------------------------------------------------------------ highlighting
  const frameHighlight = new Set(frame?.highlight ?? []);
  const compHighlight = new Set([...highlightComponents, ...(selectedComponent ? [selectedComponent] : [])]);
  const anyHighlight = frameHighlight.size > 0 || compHighlight.size > 0;
  const isHot = (el: DiagramElement) =>
    frameHighlight.has(el.id) || (el.component ? compHighlight.has(el.component) : false) || hoverId === el.id;

  const visibleEl = (el: DiagramElement) => {
    if (frame?.hidden.includes(el.id)) return false;
    if (frame?.show.includes(el.id)) return true;
    return layerVisible(el.layer);
  };

  const elements = spec.elements.map((el) => {
    const st = states.current[el.id] ?? IDENTITY;
    const ex = exploded && el.explode ? el.explode : { dx: 0, dy: 0 };
    const [cx, cy] = centre(el);
    const tr = frame?.transforms[el.id];
    const ox = tr?.ox ?? cx;
    const oy = tr?.oy ?? cy;
    const s = { ...st, dx: st.dx + ex.dx, dy: st.dy + ex.dy };
    const shown = visibleEl(el);
    const hot = isHot(el);
    const style = ROLE_STYLE[el.role];
    const open = isOpen(el);
    const clickable = Boolean(el.component && onSelectComponent);
    const common = {
      ...reactAttrs(el.attrs),
      fill: el.shape === "text" ? (el.role === "annotation" ? "#1D4ED8" : "#111827") : open ? "none" : hot && el.role !== "fluid" ? "#DBEAFE" : style.fill,
      stroke: el.shape === "text" ? "none" : hot ? "#1D4ED8" : style.stroke,
      strokeWidth: el.shape === "text" ? 0 : hot ? style.strokeWidth + 1.5 : style.strokeWidth,
      strokeDasharray: style.dash,
      strokeLinecap: "round" as const,
      strokeLinejoin: "round" as const,
    };
    const opacity = shown ? s.opacity * (anyHighlight && !hot && el.role !== "body" && el.role !== "annotation" ? 0.55 : 1) : 0;
    const label = el.label ?? (el.component ? componentNames[el.component] : undefined);
    const node =
      el.shape === "text" ? (
        <text {...common} fontSize={Number(el.attrs["font-size"] ?? 13)} fontFamily="IBM Plex Sans, sans-serif">
          {String(el.attrs.text ?? "")}
        </text>
      ) : el.shape === "rect" ? <rect {...common} />
        : el.shape === "circle" ? <circle {...common} />
        : el.shape === "ellipse" ? <ellipse {...common} />
        : el.shape === "line" ? <line {...common} />
        : el.shape === "polyline" ? <polyline {...common} />
        : el.shape === "polygon" ? <polygon {...common} />
        : <path {...common} />;
    return (
      <g
        key={el.id}
        transform={transformAttr(s, ox, oy)}
        opacity={opacity}
        style={{ transition: reduced ? undefined : "opacity 300ms ease", pointerEvents: shown ? undefined : "none" }}
        className={clickable ? "cursor-pointer focus:outline-none" : undefined}
        tabIndex={clickable && shown ? 0 : undefined}
        role={clickable ? "button" : undefined}
        aria-label={clickable ? label ?? el.component ?? el.id : undefined}
        aria-hidden={!shown || undefined}
        onClick={clickable ? () => onSelectComponent!(el.component!) : undefined}
        onKeyDown={clickable ? (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onSelectComponent!(el.component!)) : undefined}
        onMouseEnter={() => label && setHoverId(el.id)}
        onMouseLeave={() => setHoverId((h) => (h === el.id ? null : h))}
        onFocus={() => setHoverId(el.id)}
        onBlur={() => setHoverId(null)}
      >
        {label && <title>{label}</title>}
        {node}
      </g>
    );
  });

  const hovered = spec.elements.find((e) => e.id === hoverId);
  const hoverLabel = hovered ? hovered.label ?? (hovered.component ? componentNames[hovered.component] : null) : null;
  const callouts = labels
    ? spec.callouts.filter((c) => {
        const el = spec.elements.find((e) => e.id === c.target);
        return el && visibleEl(el);
      })
    : [];

  const describedBy = `${spec.viewBox}-${title}`.replace(/\W/g, "");
  return (
    <figure className="overflow-hidden rounded border border-graphite-line bg-surface">
      <div className="flex flex-wrap items-center gap-2 border-b border-graphite-line px-3 py-2">
        {spec.views.length > 0 && (
          <div role="group" aria-label="Views" className="flex flex-wrap gap-1">
            {spec.views.map((v) => (
              <button
                key={v.id}
                className={`rounded-sm px-2 py-1 text-xs ${viewId === v.id ? "bg-ink text-white" : "bg-paper text-ink hover:bg-graphite-line"}`}
                aria-pressed={viewId === v.id}
                onClick={() => {
                  setViewId(viewId === v.id ? null : v.id);
                  setLayerOn({});
                }}
              >
                {v.label}
              </button>
            ))}
          </div>
        )}
        <div className="ml-auto flex items-center gap-1">
          <button className="btn-icon h-8 w-8" onClick={() => setLabels(!labels)} aria-pressed={labels} title="Labels" aria-label="Toggle labels">
            <Tag size={15} />
          </button>
          {spec.elements.some((e) => e.explode) && (
            <button className="btn-icon h-8 w-8" onClick={() => setExploded(!exploded)} aria-pressed={exploded} title="Exploded view" aria-label="Toggle exploded view">
              <Boxes size={15} />
            </button>
          )}
          <button className="btn-icon h-8 w-8" onClick={() => setShowLayers(!showLayers)} aria-expanded={showLayers} title="Layers" aria-label="Show layers">
            <Layers size={15} />
          </button>
          <button className="btn-icon h-8 w-8" onClick={() => zoom(1 / 1.3)} title="Zoom in" aria-label="Zoom in">
            <ZoomIn size={15} />
          </button>
          <button className="btn-icon h-8 w-8" onClick={() => zoom(1.3)} title="Zoom out" aria-label="Zoom out">
            <ZoomOut size={15} />
          </button>
          <button className="btn-icon h-8 w-8" onClick={() => setVb(base)} disabled={!zoomed && vb[0] === base[0] && vb[1] === base[1]} title="Reset view" aria-label="Reset zoom">
            <Maximize2 size={15} />
          </button>
        </div>
      </div>
      {showLayers && (
        <fieldset className="flex flex-wrap gap-3 border-b border-graphite-line bg-paper px-3 py-2 text-xs">
          <legend className="sr-only">Layers</legend>
          {spec.layers.map((l) => (
            <label key={l.id} className="inline-flex items-center gap-1.5">
              <input type="checkbox" checked={layerVisible(l.id)} onChange={(e) => setLayerOn({ ...layerOn, [l.id]: e.target.checked })} />
              {l.name}
            </label>
          ))}
        </fieldset>
      )}
      <div className="blueprint-grid relative">
        <svg
          ref={svgRef}
          viewBox={vb.join(" ")}
          role="img"
          aria-labelledby={describedBy}
          className={`block w-full touch-none select-none ${zoomed ? "cursor-grab active:cursor-grabbing" : ""}`}
          style={{ height }}
          onPointerDown={(e) => {
            if (!zoomed || (e.target as Element).closest("[role=button]")) return;
            (e.target as Element).setPointerCapture?.(e.pointerId);
            drag.current = { x: e.clientX, y: e.clientY, vb };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d || !svgRef.current) return;
            const r = svgRef.current.getBoundingClientRect();
            const s = Math.max(d.vb[2] / r.width, d.vb[3] / r.height);
            setVb([d.vb[0] - (e.clientX - d.x) * s, d.vb[1] - (e.clientY - d.y) * s, d.vb[2], d.vb[3]]);
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          tabIndex={0}
          onKeyDown={(e) => {
            const step = vb[2] * 0.08;
            if (e.key === "+" || e.key === "=") zoom(1 / 1.3);
            else if (e.key === "-") zoom(1.3);
            else if (e.key === "0") setVb(base);
            else if (e.key.startsWith("Arrow") && zoomed) {
              e.preventDefault();
              const [x, y, w, h] = vb;
              const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
              const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
              setVb([x + dx, y + dy, w, h]);
            }
          }}
        >
          <title id={describedBy}>{title}</title>
          {elements}
          {callouts.map((c) => {
            const el = spec.elements.find((e) => e.id === c.target)!;
            const [tx, ty] = centre(el);
            const st = states.current[el.id] ?? IDENTITY;
            const anchor = c.x > base[0] + base[2] / 2 ? "end" : "start";
            return (
              <g key={`${c.target}-${c.text}`} aria-hidden="true">
                <line x1={tx + st.dx} y1={ty + st.dy} x2={c.x} y2={c.y} stroke="#1D4ED8" strokeWidth={1} strokeDasharray="3 3" />
                <circle cx={tx + st.dx} cy={ty + st.dy} r={3} fill="#1D4ED8" />
                <text x={c.x} y={c.y - 4} textAnchor={anchor} fontSize={12} fill="#1D4ED8" fontFamily="IBM Plex Sans, sans-serif" paintOrder="stroke" stroke="#EEF2FF" strokeWidth={4}>
                  {c.text}
                </text>
              </g>
            );
          })}
        </svg>
        {hoverLabel && (
          <div className="pointer-events-none absolute left-3 top-3 rounded-sm bg-ink px-2 py-1 text-xs text-white" aria-live="polite">
            {hoverLabel}
          </div>
        )}
        <span className="absolute bottom-2 right-3 font-mono text-[10px] text-graphite">{spec.note}</span>
      </div>
      {sequence && (
        <div className="border-t border-graphite-line px-3 py-2">
          <div className="flex items-center gap-2">
            <button className="btn-icon h-8 w-8" onClick={() => setFrameIdx(Math.max(0, frameIdx - 1))} disabled={frameIdx === 0} aria-label="Previous frame">
              <ChevronLeft size={16} />
            </button>
            {playing ? (
              <button className="btn-icon h-8 w-8" onClick={() => setPlaying(false)} aria-label="Pause animation">
                <Pause size={16} />
              </button>
            ) : (
              <button
                className="btn-icon h-8 w-8"
                aria-label="Play animation"
                onClick={() => {
                  if (frameIdx >= sequence.frames.length - 1) {
                    states.current = {};
                    setFrameIdx(0);
                  }
                  setPlaying(true);
                }}
              >
                <Play size={16} />
              </button>
            )}
            <button className="btn-icon h-8 w-8" onClick={() => setFrameIdx(Math.min(sequence.frames.length - 1, frameIdx + 1))} disabled={frameIdx >= sequence.frames.length - 1} aria-label="Next frame">
              <ChevronRight size={16} />
            </button>
            <button
              className="btn-icon h-8 w-8"
              aria-label="Replay animation"
              onClick={() => {
                states.current = {};
                setFrameIdx(0);
                setPlaying(!reduced);
              }}
            >
              <RotateCcw size={16} />
            </button>
            <div className="ml-2 flex flex-1 gap-1" aria-hidden="true">
              {sequence.frames.map((_, i) => (
                <button key={i} tabIndex={-1} onClick={() => setFrameIdx(i)} className={`h-1.5 flex-1 rounded-sm ${i <= frameIdx ? "bg-signal" : "bg-graphite-line"}`} />
              ))}
            </div>
            <span className="font-mono text-xs text-graphite">
              {frameIdx + 1}/{sequence.frames.length}
            </span>
          </div>
          <p className="mt-2 min-h-[1.5rem] text-sm" aria-live="polite">
            {frame?.caption}
          </p>
        </div>
      )}
      <figcaption className="sr-only">
        {title}. {sequence && `Animation: ${sequence.title}. ${sequence.frames.map((f, i) => `Frame ${i + 1}: ${f.caption}`).join(" ")}`}
      </figcaption>
    </figure>
  );
}
