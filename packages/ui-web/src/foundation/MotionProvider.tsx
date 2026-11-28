import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip";
import { LazyMotion, MotionConfig } from "motion/react";
import type { ReactNode } from "react";

const loadFeatures = () =>
  import("motion/react").then((mod) => mod.domAnimation);

export interface MotionProviderProps {
  children: ReactNode;
}

export function MotionProvider({ children }: MotionProviderProps) {
  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={loadFeatures} strict>
        <BaseTooltip.Provider delay={300}>{children}</BaseTooltip.Provider>
      </LazyMotion>
    </MotionConfig>
  );
}
