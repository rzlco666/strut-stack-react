import { useId } from "react";
import { cn } from "../../foundation/cn";
import { Input } from "../../primitives/Input";
import { Select } from "../../primitives/Select";

export type CurrencyCode = "USD" | "IDR" | "EUR";

export interface CurrencyInputProps {
  currency: CurrencyCode;
  onCurrencyChange: (currency: CurrencyCode) => void;
  amount: string;
  onAmountChange: (amount: string) => void;
  currencyLabel?: string;
  className?: string;
}

export function CurrencyInput({
  currency,
  onCurrencyChange,
  amount,
  onAmountChange,
  currencyLabel = "Currency",
  className,
}: CurrencyInputProps) {
  const labelId = useId();
  const safeCurrencyLabel = currencyLabel.trim() || "Currency";
  return (
    <div className={cn("flex items-center gap-1.5", className)}>
      <span id={labelId} className="sr-only">
        {safeCurrencyLabel}
      </span>
      <Select
        aria-labelledby={labelId}
        value={currency}
        onValueChange={(v) => onCurrencyChange(v as CurrencyCode)}
        className="w-24 shrink-0"
        options={[
          { value: "USD", label: "USD" },
          { value: "IDR", label: "IDR" },
          { value: "EUR", label: "EUR" },
        ]}
      />
      <Input
        type="text"
        inputMode="decimal"
        value={amount}
        onChange={(e) => onAmountChange(e.target.value)}
        placeholder="0.00"
        className="font-mono tabular-nums"
      />
    </div>
  );
}
