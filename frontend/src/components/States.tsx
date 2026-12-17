import { TriangleAlert } from "lucide-react";
import { Link } from "react-router-dom";
import { ApiError } from "@/lib/api";

export function Loading({ label = "Loading" }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="mx-auto max-w-page px-4 py-16">
      <div className="space-y-3">
        <div className="h-8 w-1/2 animate-pulse rounded bg-graphite-line motion-reduce:animate-none" />
        <div className="h-4 w-3/4 animate-pulse rounded bg-graphite-line motion-reduce:animate-none" />
        <div className="h-4 w-2/3 animate-pulse rounded bg-graphite-line motion-reduce:animate-none" />
      </div>
      <span className="sr-only">{label}…</span>
    </div>
  );
}

export function ErrorState({ error, retry }: { error: unknown; retry?: () => void }) {
  const notFound = error instanceof ApiError && error.status === 404;
  const message = notFound
    ? "We couldn't find that page. It may have been moved or unpublished."
    : error instanceof ApiError && error.status === 503
      ? error.message
      : "Something went wrong while loading this page.";
  return (
    <div className="mx-auto max-w-page px-4 py-16">
      <div className="max-w-prose rounded border border-graphite-line bg-surface p-6">
        <p className="flex items-center gap-2 font-semibold">
          <TriangleAlert size={18} className="text-caution" aria-hidden="true" />
          {notFound ? "Not found" : "Could not load"}
        </p>
        <p className="mt-2 text-graphite">{message}</p>
        <div className="mt-4 flex gap-3">
          {retry && !notFound && (
            <button className="btn-secondary" onClick={retry}>
              Try again
            </button>
          )}
          <Link className="btn-secondary" to="/">
            Go to the homepage
          </Link>
        </div>
      </div>
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded border border-dashed border-graphite-light bg-surface/60 p-6 text-center">
      <p className="font-medium">{title}</p>
      {children && <div className="mt-2 text-sm text-graphite">{children}</div>}
    </div>
  );
}

export function SectionHeader({ title, action, id }: { title: string; action?: React.ReactNode; id?: string }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4 border-b border-graphite-line pb-2">
      <h2 id={id} className="font-serif text-2xl">
        {title}
      </h2>
      {action}
    </div>
  );
}
