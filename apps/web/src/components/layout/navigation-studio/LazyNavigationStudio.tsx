import { Spinner } from "@strut/ui-web";
import { lazy, Suspense } from "react";
import type { NavigationStudioProps } from "./NavigationStudio";

const NavigationStudio = lazy(() =>
  import("./NavigationStudio").then((m) => ({
    default: m.NavigationStudio,
  })),
);

export function LazyNavigationStudio(props: NavigationStudioProps) {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-16">
          <Spinner />
        </div>
      }
    >
      <NavigationStudio {...props} />
    </Suspense>
  );
}
