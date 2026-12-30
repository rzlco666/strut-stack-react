import { useId, useRef, useState } from "react";
import { cn } from "../../foundation/cn";
import { Button } from "../../primitives/Button";
import { Switch } from "../../primitives/Switch";
import { DitherBackground } from "../effects/DitherBackground";
import { LiquidGlass } from "../effects/LiquidGlass";
import { Slider } from "../primitives/Slider";

const BACKDROPS = [
  { id: "dither", label: "Dither wave", className: "bg-surface-secondary" },
  {
    id: "midnight",
    label: "Midnight bloom",
    className: "strut-gradient-midnight",
  },
  { id: "matcha", label: "Matcha silk", className: "strut-gradient-matcha" },
  { id: "coral", label: "Coral reef", className: "strut-gradient-coral" },
  { id: "ocean", label: "Deep ocean", className: "strut-gradient-ocean" },
] as const;

export function OpticalLens({ className }: { className?: string }) {
  const refractionId = useId();
  const pressId = useId();
  const stageRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x: 78, y: 50 });
  const [dragging, setDragging] = useState(false);
  const [backdrop, setBackdrop] =
    useState<(typeof BACKDROPS)[number]["id"]>("ocean");
  const [size, setSize] = useState(120);
  const [depth, setDepth] = useState(12);
  const [bend, setBend] = useState(18);
  const [dispersion, setDispersion] = useState(5);
  const [zoom, setZoom] = useState(108);
  const [frost, setFrost] = useState(14);
  const [refraction, setRefraction] = useState(true);
  const [pressStretch, setPressStretch] = useState(true);

  const resetLens = () => {
    setPos({ x: 50, y: 50 });
    setSize(120);
    setDepth(12);
    setBend(18);
    setDispersion(5);
    setZoom(108);
    setFrost(14);
    setRefraction(true);
    setPressStretch(true);
  };

  const moveFromPointer = (clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const x = Math.max(
      12,
      Math.min(88, ((clientX - rect.left) / rect.width) * 100),
    );
    const y = Math.max(
      18,
      Math.min(82, ((clientY - rect.top) / rect.height) * 100),
    );
    setPos({ x, y });
  };

  const activeBackdrop =
    BACKDROPS.find((b) => b.id === backdrop) ?? BACKDROPS[0];

  return (
    <div className={cn("grid gap-5 lg:grid-cols-[1.25fr_1fr]", className)}>
      <div className="space-y-3">
        <div
          ref={stageRef}
          onPointerMove={(e) => {
            if (dragging) moveFromPointer(e.clientX, e.clientY);
          }}
          onPointerUp={() => setDragging(false)}
          onPointerLeave={() => setDragging(false)}
          className={cn(
            "relative h-80 w-full overflow-hidden rounded-panel border border-border-strong select-none",
            activeBackdrop.className,
          )}
        >
          {backdrop === "dither" ? (
            <DitherBackground variant="wave" tone="accent" opacity={0.45} />
          ) : null}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center">
            <span className="rounded-full border border-white/25 bg-black/25 px-2.5 py-0.5 font-mono text-[10px] text-white/90">
              OPTICAL DOME · {backdrop.toUpperCase()}
            </span>
            <span className="font-display text-[36px] leading-none text-white drop-shadow">
              Liquid Glass Optics
            </span>
            <span className="font-mono text-[11px] text-white/85">
              Drag lens or use arrow keys · {(zoom / 100).toFixed(2)}x zoom
            </span>
          </div>

          <button
            type="button"
            aria-label="Draggable optical lens"
            onPointerDown={(e) => {
              setDragging(true);
              moveFromPointer(e.clientX, e.clientY);
            }}
            onKeyDown={(e) => {
              const step = 4;
              if (e.key === "ArrowLeft")
                setPos((p) => ({ ...p, x: Math.max(12, p.x - step) }));
              if (e.key === "ArrowRight")
                setPos((p) => ({ ...p, x: Math.min(88, p.x + step) }));
              if (e.key === "ArrowUp")
                setPos((p) => ({ ...p, y: Math.max(18, p.y - step) }));
              if (e.key === "ArrowDown")
                setPos((p) => ({ ...p, y: Math.min(82, p.y + step) }));
            }}
            style={{
              left: `${pos.x}%`,
              top: `${pos.y}%`,
              width: `${size}px`,
              height: `${size}px`,
              transform: `translate(-50%, -50%) scale(${dragging ? (zoom / 100) * 1.05 : zoom / 100})`,
              boxShadow: `0 ${Math.round(depth * 0.8)}px ${depth * 2}px rgb(0 0 0 / 0.28), inset 0 1px ${dispersion}px rgb(255 255 255 / 0.55)`,
            }}
            className="absolute cursor-grab rounded-full transition-transform duration-150 active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <LiquidGlass
              variant="clear"
              refraction={refraction}
              pressStretch={pressStretch}
              bend={bend}
              frost={frost}
              className="h-full w-full rounded-full"
            >
              <span className="flex h-full w-full items-center justify-center font-mono text-[10px] text-white/95">
                LENS
              </span>
            </LiquidGlass>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {BACKDROPS.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setBackdrop(b.id)}
                className={cn(
                  "rounded-control px-2.5 py-1 text-meta font-medium transition-colors",
                  backdrop === b.id
                    ? "bg-primary-bg text-primary-fg"
                    : "bg-surface-secondary text-text-secondary hover:text-text-primary",
                )}
              >
                {b.label}
              </button>
            ))}
          </div>
          <Button size="sm" variant="ghost" onClick={resetLens}>
            Reset lens
          </Button>
        </div>
      </div>

      <div className="space-y-3.5 p-4 tactile-card">
        <Slider
          label="Size"
          value={size}
          min={72}
          max={180}
          formatValue={(v) => `${v}px`}
          onValueChange={setSize}
        />
        <Slider
          label="Depth"
          value={depth}
          min={0}
          max={24}
          onValueChange={setDepth}
        />
        <Slider
          label="Bend"
          value={bend}
          min={0}
          max={36}
          onValueChange={setBend}
        />
        <Slider
          label="Dispersion"
          value={dispersion}
          min={0}
          max={12}
          onValueChange={setDispersion}
        />
        <Slider
          label="Zoom"
          value={zoom}
          min={100}
          max={135}
          formatValue={(v) => `${(v / 100).toFixed(2)}x`}
          onValueChange={setZoom}
        />
        <Slider
          label="Frost"
          value={frost}
          min={0}
          max={36}
          formatValue={(v) => `${v}px`}
          onValueChange={setFrost}
        />
        <div className="flex items-center justify-between border-t border-border-hairline pt-2.5">
          <span
            id={refractionId}
            className="text-meta font-medium text-text-secondary"
          >
            SVG optical refraction
          </span>
          <Switch
            aria-labelledby={refractionId}
            checked={refraction}
            onCheckedChange={setRefraction}
          />
        </div>
        <div className="flex items-center justify-between">
          <span
            id={pressId}
            className="text-meta font-medium text-text-secondary"
          >
            Press squash &amp; stretch
          </span>
          <Switch
            aria-labelledby={pressId}
            checked={pressStretch}
            onCheckedChange={setPressStretch}
          />
        </div>
        <p className="rounded-control bg-surface-secondary px-2.5 py-1.5 font-mono text-[10px] text-text-muted">
          --lg-blur:{frost}px · --lg-bend:{bend} · --lg-depth:{depth} ·
          --lg-zoom:{(zoom / 100).toFixed(2)}
        </p>
      </div>
    </div>
  );
}
