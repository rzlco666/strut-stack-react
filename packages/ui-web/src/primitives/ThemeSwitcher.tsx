import { Display, Moon, Sun } from "@gravity-ui/icons";
import {
  ACCENTS,
  type AccentName,
  GLASS_MODES,
  type GlassIntensity,
  type ThemeMode,
} from "@strut/tokens";
import { useEffect } from "react";
import { cn } from "../foundation/cn";

function applyThemeToDom(theme: ThemeMode) {
  if (typeof document === "undefined") return;
  const resolved =
    theme === "system"
      ? window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"
      : theme;
  if (document.documentElement.getAttribute("data-theme") === resolved) return;
  const run = () => {
    document.documentElement.setAttribute("data-theme", resolved);
  };
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => {
      ready?: Promise<void>;
      finished?: Promise<void>;
    };
  };
  if (doc.startViewTransition) {
    const vt = doc.startViewTransition(run);
    vt?.ready?.catch(() => {});
    vt?.finished?.catch(() => {});
  } else run();
}

export interface ThemeSwitcherProps {
  value: ThemeMode;
  onChange: (theme: ThemeMode) => void;
  className?: string;
}

export function ThemeSwitcher({
  value,
  onChange,
  className,
}: ThemeSwitcherProps) {
  useEffect(() => {
    applyThemeToDom(value);
    if (value !== "system" || typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = () => applyThemeToDom("system");
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }, [value]);

  const modes: { value: ThemeMode; icon: typeof Sun; label: string }[] = [
    { value: "light", icon: Sun, label: "Light theme" },
    { value: "dark", icon: Moon, label: "Dark theme" },
    { value: "system", icon: Display, label: "System theme" },
  ];

  return (
    <div
      className={cn(
        "inline-flex items-center rounded-full bg-surface-secondary p-1 border border-border-hairline",
        className,
      )}
    >
      {modes.map((m) => {
        const Icon = m.icon;
        const active = value === m.value;
        return (
          <button
            key={m.value}
            type="button"
            aria-label={m.label}
            onClick={() => onChange(m.value)}
            className={cn(
              "rounded-full p-1.5 transition-colors",
              active
                ? "bg-surface-tertiary text-text-primary strut-surface-button"
                : "text-text-muted hover:text-text-primary",
            )}
          >
            <Icon className="h-3.5 w-3.5" />
          </button>
        );
      })}
    </div>
  );
}

export interface AccentPickerProps {
  value: AccentName;
  onChange: (accent: AccentName) => void;
  className?: string;
}

export function AccentPicker({
  value,
  onChange,
  className,
}: AccentPickerProps) {
  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-accent", value);
    }
  }, [value]);

  return (
    <div className={cn("inline-flex items-center gap-1.5", className)}>
      {ACCENTS.map((acc) => (
        <button
          key={acc}
          type="button"
          aria-label={`Accent ${acc}`}
          data-accent-swatch={acc}
          onClick={() => onChange(acc)}
          className={cn(
            "h-5 w-5 rounded-full transition-transform",
            value === acc
              ? "ring-2 ring-text-primary ring-offset-2 ring-offset-surface scale-110"
              : "opacity-80 hover:opacity-100",
          )}
        />
      ))}
    </div>
  );
}

export interface GlassIntensityPickerProps {
  value: GlassIntensity;
  onChange: (glass: GlassIntensity) => void;
  className?: string;
}

export function GlassIntensityPicker({
  value,
  onChange,
  className,
}: GlassIntensityPickerProps) {
  return (
    <div
      className={cn(
        "inline-flex items-center rounded-full bg-surface-secondary p-1 border border-border-hairline",
        className,
      )}
    >
      {GLASS_MODES.map((g) => (
        <button
          key={g}
          type="button"
          onClick={() => onChange(g)}
          className={cn(
            "rounded-full px-2.5 py-1 text-[11px] font-medium capitalize transition-colors",
            value === g
              ? "bg-surface-tertiary text-text-primary strut-surface-button"
              : "text-text-muted hover:text-text-primary",
          )}
        >
          {g}
        </button>
      ))}
    </div>
  );
}

export interface LocaleSwitcherProps {
  value: "en" | "id";
  onChange: (locale: "en" | "id") => void;
  className?: string;
}

export function LocaleSwitcher({
  value,
  onChange,
  className,
}: LocaleSwitcherProps) {
  return (
    <button
      type="button"
      onClick={() => onChange(value === "en" ? "id" : "en")}
      className={cn(
        "inline-flex h-8 items-center rounded-xl border border-border-hairline bg-surface-elevated px-2.5 text-xs font-medium text-text-primary hover:bg-surface",
        className,
      )}
    >
      {value.toUpperCase()}
    </button>
  );
}
