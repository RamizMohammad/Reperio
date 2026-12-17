import { Suspense, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import { Html, OrbitControls, useGLTF } from "@react-three/drei";
import type { Group, Mesh } from "three";
import { Boxes, RotateCcw } from "lucide-react";
import { useReducedMotion } from "@/lib/hooks";
import type { ModelPart, ModelSpec } from "@/lib/types";

function Part({ part, exploded, hot, onPick, reduced }: { part: ModelPart; exploded: boolean; hot: boolean; onPick: (p: ModelPart) => void; reduced: boolean }) {
  const ref = useRef<Mesh>(null);
  const [hover, setHover] = useState(false);
  const target = useMemo(() => {
    const e = exploded && part.explode ? part.explode : [0, 0, 0];
    return [part.position[0] + (e[0] ?? 0), part.position[1] + (e[1] ?? 0), part.position[2] + (e[2] ?? 0)] as const;
  }, [exploded, part]);
  useFrame((_, dt) => {
    const m = ref.current;
    if (!m) return;
    const k = reduced ? 1 : Math.min(1, dt * 6);
    m.position.x += (target[0] - m.position.x) * k;
    m.position.y += (target[1] - m.position.y) * k;
    m.position.z += (target[2] - m.position.z) * k;
  });
  const s = part.size;
  return (
    <mesh
      ref={ref}
      position={part.position as [number, number, number]}
      rotation={part.rotation as [number, number, number]}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        setHover(true);
      }}
      onPointerOut={() => setHover(false)}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        onPick(part);
      }}
    >
      {part.geometry === "box" && <boxGeometry args={[s[0], s[1] ?? s[0], s[2] ?? s[0]]} />}
      {part.geometry === "cylinder" && <cylinderGeometry args={[s[0], s[0], s[1] ?? 1, 32]} />}
      {part.geometry === "sphere" && <sphereGeometry args={[s[0], 32, 16]} />}
      <meshStandardMaterial color={hot || hover ? "#1D4ED8" : part.color} roughness={0.6} metalness={0.15} />
      {(hover || hot) && (
        <Html distanceFactor={8} position={[0, (s[1] ?? s[0]) / 2 + 0.15, 0]} center>
          <span className="whitespace-nowrap rounded-sm bg-ink px-2 py-0.5 text-xs text-white">{part.label}</span>
        </Html>
      )}
    </mesh>
  );
}

function Gltf({ url }: { url: string }) {
  const { scene } = useGLTF(url);
  return <primitive object={scene} />;
}

function Spin({ children, enabled }: { children: React.ReactNode; enabled: boolean }) {
  const g = useRef<Group>(null);
  useFrame((_, dt) => {
    if (enabled && g.current) g.current.rotation.y += dt * 0.15;
  });
  return <group ref={g}>{children}</group>;
}

export default function ModelViewer({ spec, title, highlightComponents = [], onSelectComponent, height = 380 }: {
  spec: ModelSpec; title: string; highlightComponents?: string[]; onSelectComponent?: (c: string) => void; height?: number;
}) {
  const reduced = useReducedMotion();
  const [exploded, setExploded] = useState(false);
  const [picked, setPicked] = useState<ModelPart | null>(null);
  const [spin, setSpin] = useState(!reduced);
  const [key, setKey] = useState(0);
  const hot = new Set(highlightComponents);
  const cam = (spec.camera?.length === 3 ? spec.camera : [4, 3, 5]) as [number, number, number];

  return (
    <figure className="overflow-hidden rounded border border-graphite-line bg-surface">
      <div className="flex items-center gap-2 border-b border-graphite-line px-3 py-2 text-xs text-graphite">
        <span>Drag to rotate, scroll or pinch to zoom. Select a part to name it.</span>
        <div className="ml-auto flex gap-1">
          {spec.parts.some((p) => p.explode) && (
            <button className="btn-icon h-8 w-8" aria-pressed={exploded} onClick={() => setExploded(!exploded)} title="Exploded view" aria-label="Toggle exploded view">
              <Boxes size={15} />
            </button>
          )}
          <button
            className="btn-icon h-8 w-8"
            onClick={() => {
              setKey(key + 1);
              setExploded(false);
              setPicked(null);
            }}
            title="Reset camera"
            aria-label="Reset camera"
          >
            <RotateCcw size={15} />
          </button>
          <button className="btn-secondary h-8 px-2 text-xs" aria-pressed={spin} onClick={() => setSpin(!spin)}>
            {spin ? "Stop turning" : "Turn slowly"}
          </button>
        </div>
      </div>
      <div style={{ height }} className="blueprint-grid" role="img" aria-label={`${title}. 3D model with ${spec.parts.map((p) => p.label).join(", ")}.`}>
        <Canvas key={key} camera={{ position: cam, fov: 40 }} dpr={[1, 2]} frameloop="always">
          <ambientLight intensity={0.7} />
          <directionalLight position={[5, 8, 5]} intensity={1.1} />
          <directionalLight position={[-4, 3, -2]} intensity={0.4} />
          <Suspense fallback={null}>
            <Spin enabled={spin && !reduced}>
              {spec.gltf_url ? (
                <Gltf url={spec.gltf_url} />
              ) : (
                spec.parts.map((p) => (
                  <Part
                    key={p.id}
                    part={p}
                    exploded={exploded}
                    reduced={reduced}
                    hot={Boolean(p.component && hot.has(p.component)) || picked?.id === p.id}
                    onPick={(part) => {
                      setPicked(part);
                      if (part.component && onSelectComponent) onSelectComponent(part.component);
                    }}
                  />
                ))
              )}
            </Spin>
          </Suspense>
          <OrbitControls makeDefault enableDamping={!reduced} />
        </Canvas>
      </div>
      <figcaption className="flex items-center justify-between border-t border-graphite-line px-3 py-2 text-xs">
        <span aria-live="polite">{picked ? `Selected: ${picked.label}` : spec.note}</span>
        <span className="font-mono text-graphite">{spec.note}</span>
      </figcaption>
    </figure>
  );
}
