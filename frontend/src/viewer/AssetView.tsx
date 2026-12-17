import { lazy, Suspense } from "react";
import type { DiagramSpec, Media, ModelSpec } from "@/lib/types";
import { DiagramViewer } from "./DiagramViewer";

const ModelViewer = lazy(() => import("./ModelViewer"));
const LottiePlayer = lazy(() => import("./LottiePlayer"));

export interface AssetViewProps {
  asset: Media;
  view?: string | null;
  sequence?: string | null;
  caption?: string;
  highlightComponents?: string[];
  selectedComponent?: string | null;
  onSelectComponent?: (component: string) => void;
  componentNames?: Record<string, string>;
  height?: number;
  autoplay?: boolean;
}

/** Renders any media asset: SVG diagram spec, 3D model, Lottie animation or image. */
export function AssetView({ asset, view, sequence, caption, height, ...rest }: AssetViewProps) {
  const fallback = <div className="animate-pulse rounded border border-graphite-line bg-surface" style={{ height: height ?? 380 }} />;
  let body: React.ReactNode;
  if (asset.kind === "diagram" && asset.spec) {
    body = <DiagramViewer spec={asset.spec as unknown as DiagramSpec} title={asset.alt || asset.title} view={view} sequence={sequence} height={height} {...rest} />;
  } else if (asset.kind === "model3d" && (asset.spec || asset.url)) {
    const spec = (asset.spec as unknown as ModelSpec) ?? { note: "", gltf_url: asset.url, camera: [4, 3, 5], parts: [] };
    body = (
      <Suspense fallback={fallback}>
        <ModelViewer spec={{ ...spec, gltf_url: spec.gltf_url ?? (asset.url && !asset.spec ? asset.url : null) }} title={asset.alt || asset.title} height={height} highlightComponents={rest.highlightComponents} onSelectComponent={rest.onSelectComponent} />
      </Suspense>
    );
  } else if (asset.kind === "lottie" && asset.url) {
    body = (
      <Suspense fallback={fallback}>
        <LottiePlayer url={asset.url} title={asset.alt || asset.title} height={height} />
      </Suspense>
    );
  } else if (asset.kind === "image" && asset.url) {
    body = <img src={asset.url} alt={asset.alt} loading="lazy" className="w-full rounded border border-graphite-line bg-surface object-contain" style={{ maxHeight: height ?? 480 }} />;
  } else {
    body = <p className="rounded border border-graphite-line bg-surface p-4 text-sm text-graphite">This visual is not available.</p>;
  }
  return (
    <div>
      {body}
      {(caption || asset.credit) && (
        <p className="mt-2 text-sm text-graphite">
          {caption}
          {asset.credit && <span className="ml-1 text-xs">({asset.credit})</span>}
        </p>
      )}
    </div>
  );
}
