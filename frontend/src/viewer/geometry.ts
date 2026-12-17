import type { DiagramElement, Transform } from "@/lib/types";

export interface TState { dx: number; dy: number; rotate: number; scale: number; opacity: number }
export const IDENTITY: TState = { dx: 0, dy: 0, rotate: 0, scale: 1, opacity: 1 };

export function toState(t?: Transform): TState {
  return {
    dx: t?.dx ?? 0,
    dy: t?.dy ?? 0,
    rotate: t?.rotate ?? 0,
    scale: t?.scale ?? 1,
    opacity: t?.opacity ?? 1,
  };
}

export function lerpState(a: TState, b: TState, k: number): TState {
  const l = (x: number, y: number) => x + (y - x) * k;
  return { dx: l(a.dx, b.dx), dy: l(a.dy, b.dy), rotate: l(a.rotate, b.rotate), scale: l(a.scale, b.scale), opacity: l(a.opacity, b.opacity) };
}

export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const num = (v: unknown) => (typeof v === "number" ? v : parseFloat(String(v ?? 0))) || 0;

/** Approximate centre of an element, used as the default rotate/scale origin and callout anchor. */
export function centre(el: DiagramElement): [number, number] {
  const a = el.attrs;
  switch (el.shape) {
    case "rect":
      return [num(a.x) + num(a.width) / 2, num(a.y) + num(a.height) / 2];
    case "circle":
    case "ellipse":
      return [num(a.cx), num(a.cy)];
    case "line":
      return [(num(a.x1) + num(a.x2)) / 2, (num(a.y1) + num(a.y2)) / 2];
    case "text":
      return [num(a.x), num(a.y)];
    default: {
      const src = String(a.points ?? a.d ?? "");
      // Absolute coordinate pairs only; good enough for an anchor point.
      const nums = (src.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
      const xs: number[] = [];
      const ys: number[] = [];
      for (let i = 0; i + 1 < nums.length; i += 2) {
        xs.push(nums[i]);
        ys.push(nums[i + 1]);
      }
      if (!xs.length) return [0, 0];
      return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
    }
  }
}

export function transformAttr(s: TState, ox: number, oy: number): string | undefined {
  const parts: string[] = [];
  if (s.dx || s.dy) parts.push(`translate(${s.dx.toFixed(2)} ${s.dy.toFixed(2)})`);
  if (s.rotate) parts.push(`rotate(${s.rotate.toFixed(2)} ${ox} ${oy})`);
  if (s.scale !== 1) parts.push(`translate(${ox} ${oy}) scale(${s.scale.toFixed(3)}) translate(${-ox} ${-oy})`);
  return parts.length ? parts.join(" ") : undefined;
}

export function parseViewBox(vb: string): [number, number, number, number] {
  const n = vb.trim().split(/[\s,]+/).map(Number);
  return [n[0] || 0, n[1] || 0, n[2] || 100, n[3] || 100];
}

/** Map spec attribute names (SVG/kebab-case) to React props. */
export function reactAttrs(attrs: Record<string, string | number>): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "text") continue;
    out[k.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())] = v;
  }
  return out;
}
