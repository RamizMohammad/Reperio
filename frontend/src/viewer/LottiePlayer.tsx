import { useEffect, useRef, useState } from "react";
import Lottie, { type LottieRefCurrentProps } from "lottie-react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { useReducedMotion } from "@/lib/hooks";

export default function LottiePlayer({ url, title, height = 320 }: { url: string; title: string; height?: number }) {
  const reduced = useReducedMotion();
  const ref = useRef<LottieRefCurrentProps | null>(null);
  const [data, setData] = useState<unknown>(null);
  const [error, setError] = useState(false);
  const [playing, setPlaying] = useState(!reduced);

  useEffect(() => {
    let live = true;
    fetch(url)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => live && setData(d))
      .catch(() => live && setError(true));
    return () => {
      live = false;
    };
  }, [url]);

  if (error) return <p className="rounded border border-graphite-line bg-surface p-4 text-sm text-graphite">The animation could not be loaded.</p>;
  if (!data) return <div className="animate-pulse rounded border border-graphite-line bg-surface" style={{ height }} />;
  return (
    <figure className="overflow-hidden rounded border border-graphite-line bg-surface">
      <div style={{ height }} role="img" aria-label={title}>
        <Lottie lottieRef={ref} animationData={data} autoplay={!reduced} loop style={{ height: "100%" }} />
      </div>
      <figcaption className="flex items-center gap-1 border-t border-graphite-line px-3 py-2">
        <button
          className="btn-icon h-8 w-8"
          aria-label={playing ? "Pause animation" : "Play animation"}
          onClick={() => {
            if (playing) ref.current?.pause();
            else ref.current?.play();
            setPlaying(!playing);
          }}
        >
          {playing ? <Pause size={15} /> : <Play size={15} />}
        </button>
        <button
          className="btn-icon h-8 w-8"
          aria-label="Replay animation"
          onClick={() => {
            ref.current?.goToAndPlay(0, true);
            setPlaying(true);
          }}
        >
          <RotateCcw size={15} />
        </button>
        <span className="ml-2 text-xs text-graphite">{title}</span>
      </figcaption>
    </figure>
  );
}
