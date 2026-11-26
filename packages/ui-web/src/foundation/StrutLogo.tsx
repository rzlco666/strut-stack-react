import type { SVGProps } from "react";
import { cn } from "./cn";

export interface StrutLogoProps extends SVGProps<SVGSVGElement> {
  size?: number;
}

export function StrutLogo({ size = 24, className, ...props }: StrutLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Strut Stack"
      className={cn("text-current", className)}
      {...props}
    >
      <path d="M4 6.5L12 3L20 6.5V10L12 6.5L4 10V6.5Z" fill="currentColor" />
      <path
        d="M4 14L12 10.5L20 14V17.5L12 21L4 17.5V14Z"
        fill="currentColor"
        fillOpacity="0.65"
      />
    </svg>
  );
}
