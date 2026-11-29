import type { CommandItem } from "@strut/ui-web";
import { lazy, Suspense, useEffect, useRef } from "react";

const CommandPalette = lazy(() =>
  import("@strut/ui-web/command-palette").then((m) => ({
    default: m.CommandPalette,
  })),
);

export function LazyCommandPalette({
  items,
  open,
  onOpenChange,
  placeholder,
}: {
  items: CommandItem[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  placeholder?: string;
}) {
  const stateRef = useRef({ open, onOpenChange });
  stateRef.current = { open, onOpenChange };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        stateRef.current.onOpenChange(!stateRef.current.open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  if (!open) return null;
  return (
    <Suspense fallback={null}>
      <CommandPalette
        items={items}
        open={open}
        onOpenChange={onOpenChange}
        placeholder={placeholder}
        disableGlobalShortcut
      />
    </Suspense>
  );
}
