import { Xmark } from "@gravity-ui/icons";
import { type ReactNode, useEffect, useState } from "react";
import { cn } from "../../foundation/cn";
import { Sheet } from "../../primitives/Sheet";

function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(min-width: 1280px)").matches
      : true,
  );
  useEffect(() => {
    const mql = window.matchMedia("(min-width: 1280px)");
    setIsDesktop(mql.matches);
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);
  return isDesktop;
}

export interface SplitWorkspaceProps {
  children: ReactNode;
  inspector?: ReactNode;
  inspectorOpen: boolean;
  onInspectorOpenChange: (open: boolean) => void;
  inspectorTitle?: string | undefined;
  inspectorDescription?: string | undefined;
  className?: string;
}

export function SplitWorkspace({
  children,
  inspector,
  inspectorOpen,
  onInspectorOpenChange,
  inspectorTitle = "Inspector",
  inspectorDescription,
  className,
}: SplitWorkspaceProps) {
  const isDesktop = useIsDesktop();
  const showDocked = Boolean(inspector && inspectorOpen);

  return (
    <div
      className={cn(
        "@container flex min-w-0 flex-col items-start gap-5 @3xl:flex-row",
        className,
      )}
    >
      <div className="w-full min-w-0 flex-1 space-y-5">{children}</div>
      {isDesktop && showDocked ? (
        <aside
          aria-label={inspectorTitle}
          className="flex w-full shrink-0 flex-col tactile-card @3xl:sticky @3xl:top-20 @3xl:w-[340px] @3xl:max-h-[calc(100vh-6.5rem)] overflow-hidden"
        >
          <div className="flex items-start justify-between gap-3 border-b border-border-hairline px-5 py-4">
            <div className="min-w-0">
              <h2 className="truncate text-[14px] font-semibold text-text-primary">
                {inspectorTitle}
              </h2>
              {inspectorDescription ? (
                <p className="mt-0.5 truncate text-xs text-text-muted">
                  {inspectorDescription}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => onInspectorOpenChange(false)}
              aria-label="Close inspector"
              className="rounded-lg p-1 text-text-muted hover:bg-surface-secondary hover:text-text-primary transition-colors"
            >
              <Xmark className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-5 strut-scrollbar">
            {inspector}
          </div>
        </aside>
      ) : null}
      {!isDesktop && inspector ? (
        <div>
          <Sheet
            open={inspectorOpen}
            onOpenChange={onInspectorOpenChange}
            title={inspectorTitle}
            {...(inspectorDescription
              ? { description: inspectorDescription }
              : {})}
            size="md"
          >
            {inspector}
          </Sheet>
        </div>
      ) : null}
    </div>
  );
}

export function InspectorSection({
  title,
  children,
  className,
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("space-y-2.5", className)}>
      <h3 className="text-xs font-medium text-text-muted">{title}</h3>
      {children}
    </section>
  );
}
