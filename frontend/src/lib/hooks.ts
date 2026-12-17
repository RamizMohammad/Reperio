import { useEffect, useState } from "react";
import { useReducedMotion as fmReducedMotion } from "framer-motion";

/** True when the user asked the OS to reduce motion. Animations fall back to final states. */
export function useReducedMotion(): boolean {
  return fmReducedMotion() ?? false;
}

export function useDebounced<T>(value: T, ms = 200): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export function useDocumentTitle(title: string | undefined) {
  useEffect(() => {
    if (title) document.title = `${title} · Reperio`;
  }, [title]);
}
