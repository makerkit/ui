'use client';

import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@kit/ui/select';

export function StudioSelect({
  label,
  value,
  onChange,
  choices,
  placeholder,
  compact,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  choices: ReadonlyArray<{ value: string; label: string }>;
  placeholder?: string;
  compact?: boolean;
}) {
  const selected = choices.find((item) => item.value === value);

  return (
    <Select
      value={selected?.value ?? null}
      onValueChange={(next) => {
        if (typeof next === 'string') {
          onChange(next);
        }
      }}
    >
      <SelectTrigger
        aria-label={label}
        className={
          compact
            ? 'max-w-44 text-[13px]'
            : 'bg-background w-full min-w-0 text-[13px] data-[size=default]:h-9'
        }
      >
        <SelectValue className="min-w-0">
          <span className="truncate">
            {selected?.label ?? placeholder ?? 'Choose an option'}
          </span>
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {choices.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
