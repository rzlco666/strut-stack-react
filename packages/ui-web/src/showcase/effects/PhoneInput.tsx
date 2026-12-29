import { useId } from "react";
import { cn } from "../../foundation/cn";
import { Input } from "../../primitives/Input";
import { Select } from "../../primitives/Select";

export interface PhoneInputProps {
  countryCode: string;
  onCountryCodeChange: (code: string) => void;
  phone: string;
  onPhoneChange: (phone: string) => void;
  countryCodeLabel?: string;
  className?: string;
}

export function PhoneInput({
  countryCode,
  onCountryCodeChange,
  phone,
  onPhoneChange,
  countryCodeLabel = "Country code",
  className,
}: PhoneInputProps) {
  const labelId = useId();
  const safeCountryCodeLabel = countryCodeLabel.trim() || "Country code";
  return (
    <div className={cn("flex items-center gap-1.5", className)}>
      <span id={labelId} className="sr-only">
        {safeCountryCodeLabel}
      </span>
      <Select
        aria-labelledby={labelId}
        value={countryCode}
        onValueChange={onCountryCodeChange}
        className="w-24 shrink-0"
        options={[
          { value: "+62", label: "+62" },
          { value: "+1", label: "+1" },
          { value: "+65", label: "+65" },
          { value: "+44", label: "+44" },
          { value: "+81", label: "+81" },
        ]}
      />
      <Input
        type="tel"
        inputMode="tel"
        value={phone}
        onChange={(e) => onPhoneChange(e.target.value)}
        placeholder="812 3456 7890"
        className="font-mono tabular-nums"
      />
    </div>
  );
}
