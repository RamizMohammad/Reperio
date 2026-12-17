import { useCallback, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { useAuth } from "./auth";
import type { ManualDetail, Progress } from "./types";

export interface ProgressState {
  completed: number[];
  gates: string[];
  current: number;
  status: "in_progress" | "completed";
  revision: number;
}

const key = (slug: string) => `reperio.progress.${slug}`;

function readLocal(slug: string): ProgressState | null {
  try {
    const raw = localStorage.getItem(key(slug));
    return raw ? (JSON.parse(raw) as ProgressState) : null;
  } catch {
    return null;
  }
}

/**
 * Repair progress for one manual. Signed-in users sync to the server (resumable on any device);
 * visitors keep progress in this browser.
 */
export function useManualProgress(manual: ManualDetail | undefined) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const slug = manual?.slug ?? "";
  const remote = useQuery({
    queryKey: ["progress", slug, user?.id],
    queryFn: () => api.get<Progress | null>(`/me/progress/${slug}`),
    enabled: Boolean(user && slug),
  });
  const [state, setState] = useState<ProgressState | null>(null);

  useEffect(() => {
    if (!manual) return;
    if (user) {
      if (remote.isSuccess) {
        const p = remote.data;
        setState(
          p
            ? { completed: p.completed_steps, gates: p.acknowledged_gates, current: p.current_step, status: p.status, revision: p.revision_number }
            : null,
        );
      }
    } else setState(readLocal(manual.slug));
  }, [manual, user, remote.isSuccess, remote.data]);

  const save = useCallback(
    async (next: ProgressState) => {
      if (!manual) return;
      setState(next);
      if (user) {
        try {
          await api.put(`/me/progress/${manual.slug}`, {
            completed_steps: next.completed,
            current_step: next.current,
            acknowledged_gates: next.gates,
            status: next.status,
          });
          qc.invalidateQueries({ queryKey: ["dashboard"] });
        } catch {
          // Keep the local state so the user doesn't lose their place; it syncs on the next change.
        }
      } else localStorage.setItem(key(manual.slug), JSON.stringify(next));
    },
    [manual, user, qc],
  );

  const base = (): ProgressState => state ?? { completed: [], gates: [], current: 1, status: "in_progress", revision: manual?.revision.number ?? 1 };

  return {
    ready: !user || remote.isFetched,
    state,
    outdated: Boolean(state && manual && state.revision !== manual.revision.number),
    isDone: (n: number) => Boolean(state?.completed.includes(n)),
    gateOk: (id: string) => Boolean(state?.gates.includes(id)),
    allGatesOk: () => (manual?.content.safety.gates ?? []).every((g) => state?.gates.includes(g.id)),
    setStepDone: (n: number, done: boolean) => {
      const b = base();
      const completed = done ? [...new Set([...b.completed, n])].sort((x, y) => x - y) : b.completed.filter((x) => x !== n);
      return save({ ...b, completed, status: "in_progress", revision: manual!.revision.number });
    },
    setCurrent: (n: number) => {
      const b = base();
      if (b.current === n) return Promise.resolve();
      return save({ ...b, current: n });
    },
    acknowledge: (ids: string[]) => {
      const b = base();
      return save({ ...b, gates: [...new Set([...b.gates, ...ids])] });
    },
    complete: () => {
      const b = base();
      const all = manual!.content.steps.map((_, i) => i + 1);
      return save({ ...b, completed: all, current: all.length, status: "completed", revision: manual!.revision.number });
    },
    reset: async () => {
      if (!manual) return;
      setState(null);
      if (user) {
        await api.del(`/me/progress/${manual.slug}`);
        qc.invalidateQueries({ queryKey: ["progress", manual.slug] });
        qc.invalidateQueries({ queryKey: ["dashboard"] });
      } else localStorage.removeItem(key(manual.slug));
    },
  };
}
