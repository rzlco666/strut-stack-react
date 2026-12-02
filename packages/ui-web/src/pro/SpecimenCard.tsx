import type {
  ColorSpecimen,
  GradientPreset,
  TypographySpecimen,
} from "@strut/tokens";
import { cn } from "../foundation/cn";
import { Badge } from "../primitives/Badge";

export function ColorSpecimenCard({
  specimen,
  className,
}: {
  specimen: ColorSpecimen;
  className?: string;
}) {
  return (
    <div
      className={cn("flex flex-col overflow-hidden tactile-card", className)}
    >
      <div
        className="relative flex h-32 flex-col justify-between p-3.5"
        style={{ backgroundColor: specimen.ramp[3] ?? specimen.ramp[0] }}
      >
        <div className="flex items-center justify-between gap-2">
          <Badge
            tone="neutral"
            className="shrink-0 whitespace-nowrap bg-surface/90 text-text-primary"
          >
            {specimen.role}
          </Badge>
          <span className="truncate whitespace-nowrap rounded-control bg-surface/90 px-2 py-0.5 font-mono text-[10px] text-text-primary">
            {specimen.oklch}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 rounded-control bg-surface/90 px-2.5 py-1.5 backdrop-blur-sm">
          <span className="truncate text-meta font-semibold text-text-primary">
            {specimen.name}
          </span>
          <span className="shrink-0 font-mono text-[10px] text-text-muted">
            {specimen.token}
          </span>
        </div>
      </div>
      <div className="space-y-3 p-3.5">
        <div className="grid grid-cols-2 gap-2 text-[11px]">
          <div className="rounded-control bg-surface-secondary px-2 py-1.5">
            <div className="flex items-center justify-between font-mono text-[10px] text-text-muted">
              <span>LIGHT</span>
              <span>{specimen.hexLight}</span>
            </div>
            <p className="mt-0.5 whitespace-nowrap font-mono font-medium text-text-primary">
              Aa {specimen.contrastLight}
            </p>
          </div>
          <div className="rounded-control bg-surface-secondary px-2 py-1.5">
            <div className="flex items-center justify-between font-mono text-[10px] text-text-muted">
              <span>DARK</span>
              <span>{specimen.hexDark}</span>
            </div>
            <p className="mt-0.5 whitespace-nowrap font-mono font-medium text-text-primary">
              Aa {specimen.contrastDark}
            </p>
          </div>
        </div>
        <p className="truncate text-[11px] text-text-muted">
          {specimen.replaces}
        </p>
        <div className="grid grid-cols-7 gap-1 pt-0.5">
          {specimen.ramp.map((stop) => (
            <span
              key={stop}
              className="h-3 rounded-sm border border-border-hairline"
              style={{ backgroundColor: stop }}
              title={stop}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export function TypographySpecimenCard({
  specimen,
  active = false,
  onSelect,
  className,
}: {
  specimen: TypographySpecimen;
  active?: boolean;
  onSelect?: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "flex flex-col justify-between p-4 text-left tactile-card transition-all",
        active && "ring-2 ring-accent",
        className,
      )}
    >
      <div className="flex w-full items-center justify-between gap-2">
        <Badge tone={active ? "accent" : "neutral"}>{specimen.role}</Badge>
        <span className="font-mono text-[10px] text-text-muted">
          {specimen.license}
        </span>
      </div>
      <div className="my-3 flex items-baseline justify-between gap-3">
        <span className="text-[36px] font-semibold leading-none tracking-tight text-text-primary">
          Aa
        </span>
        <span className="truncate font-mono text-[11px] text-text-muted">
          {specimen.cssVar}
        </span>
      </div>
      <div className="space-y-1">
        <p className="text-body font-semibold text-text-primary">
          {specimen.label}
        </p>
        <p className="text-meta text-text-secondary">
          {specimen.designer} · {specimen.standInFor}
        </p>
      </div>
    </button>
  );
}

export function GradientSpecimenCard({
  gradient,
  className,
}: {
  gradient: GradientPreset;
  className?: string;
}) {
  return (
    <div className={cn("overflow-hidden tactile-card", className)}>
      <div className="grid h-36 grid-cols-[44px_1fr]">
        <div className="grid grid-rows-5">
          {gradient.stops.map((s) => (
            <div
              key={s.pos}
              className="flex items-center justify-center font-mono text-[9px]"
              style={{ backgroundColor: s.oklch }}
              title={`${s.pos} · ${s.hex}`}
            >
              <span className="rounded bg-black/40 px-1 py-0.5 text-white backdrop-blur-[2px]">
                {s.pos}
              </span>
            </div>
          ))}
        </div>
        <div
          className={cn(
            "relative flex flex-col justify-between p-3",
            gradient.className,
          )}
        >
          <div className="flex justify-end">
            <span className="rounded-full bg-black/40 px-2 py-0.5 font-mono text-[10px] text-white backdrop-blur-sm">
              {gradient.mood}
            </span>
          </div>
          <div className="rounded-control bg-black/45 px-2.5 py-1.5 text-white backdrop-blur-sm">
            <p className="text-meta font-semibold">{gradient.name}</p>
            <p className="font-mono text-[10px] text-white/80">
              .{gradient.className}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
