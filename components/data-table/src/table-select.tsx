import type { ComponentProps, ReactNode } from 'react';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@kit/ui/select';

export function TableSelect({
  label,
  trigger,
  value,
  options,
  onChange,
  placeholder,
  children,
  title,
  disabled = false,
  autoFocus = false,
  className = '',
}: {
  label: string;
  trigger?: ComponentProps<typeof SelectTrigger>['render'];
  value: string | null;
  options: ReadonlyArray<string | { value: string; label: string }>;
  onChange: (value: string) => void;
  placeholder?: string;
  children?: ReactNode;
  title?: string;
  disabled?: boolean;
  autoFocus?: boolean;
  className?: string;
}) {
  const items = options.map((option) =>
    typeof option === 'string' ? { value: option, label: option } : option,
  );

  const selected = items.find((item) => item.value === value);

  return (
    <Select
      value={selected?.value ?? null}
      disabled={disabled}
      onValueChange={(next) => {
        if (next !== null) {
          onChange(next);
        }
      }}
    >
      <SelectTrigger
        render={trigger}
        aria-label={label}
        title={title}
        autoFocus={autoFocus}
        className={'min-w-0 text-xs font-medium ' + className}
      >
        {children ?? (
          <SelectValue className="min-w-0">
            <span className="truncate">
              {selected?.label ?? placeholder ?? value}
            </span>
          </SelectValue>
        )}
      </SelectTrigger>
      <SelectContent
        alignItemWithTrigger={false}
        className="w-max max-w-[90vw] min-w-(--anchor-width)"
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
