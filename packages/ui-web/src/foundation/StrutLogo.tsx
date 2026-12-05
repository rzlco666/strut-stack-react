import type { SVGProps } from "react";
import { cn } from "./cn";

export interface StrutLogoProps extends SVGProps<SVGSVGElement> {
  size?: number;
  brandName?: string;
}

export function StrutLogo({
  size = 24,
  brandName = "Strut Stack",
  className,
  ...props
}: StrutLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 256 256"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label={brandName}
      className={cn("text-current", className)}
      {...props}
    >
      <polygon points="104,34 232,34 188,78 60,78" fill="currentColor" />
      <polygon points="86,106 214,106 170,150 42,150" fill="currentColor" />
      <polygon points="68,178 196,178 152,222 24,222" fill="currentColor" />
    </svg>
  );
}
