import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { ManualDetail } from "@/lib/types";

export function useManual(slug: string | undefined) {
  const q = useQuery({
    queryKey: ["manual", slug],
    queryFn: () => api.get<ManualDetail>(`/manuals/${slug}`),
    enabled: Boolean(slug),
  });
  // Count one view per manual per browser session.
  useEffect(() => {
    if (!slug || !q.data) return;
    const k = `reperio.viewed.${slug}`;
    if (sessionStorage.getItem(k)) return;
    sessionStorage.setItem(k, "1");
    api.post(`/manuals/${slug}/view`).catch(() => undefined);
  }, [slug, q.data]);
  return q;
}

export function componentNames(m: ManualDetail): Record<string, string> {
  return Object.fromEntries(m.product_components.map((c) => [c.id, c.name]));
}
