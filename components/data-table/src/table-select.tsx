import type { ReactNode } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@kit/ui/select";

export function TableSelect({
  label,
  value,
  options,
  onChange,
  placeholder,
  children,
  title,
  disabled = false,
  autoFocus = false,
  className = "",
}: {
  label: string;
  value: string | null;
  options: readonly (string | { value: string; label: string })[];
  onChange: (value: string) => void;
  placeholder?: string;
  children?: ReactNode;
  title?: string;
  disabled?: boolean;
  autoFocus?: boolean;
  className?: string;
}) {
  const items = options.map((option) =>
    typeof option === "string" ? { value: option, label: option } : option,
  );
  return (
    <Select
      value={value}
      disabled={disabled}
      onValueChange={(next) => {
        if (next !== null) onChange(next);
      }}
    >
      <SelectTrigger
        aria-label={label}
        title={title}
        autoFocus={autoFocus}
        className={"min-w-0 text-xs font-medium " + className}
      >
        {children ?? (
          <SelectValue className="min-w-0">
            <span className="truncate">
              {items.find((item) => item.value === value)?.label ?? placeholder ?? value}
            </span>
          </SelectValue>
        )}
      </SelectTrigger>
      <SelectContent
        alignItemWithTrigger={false}
        className="w-max min-w-(--anchor-width) max-w-[90vw]"
      >
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
