import { FileCode2, Plus, X } from 'lucide-react';
import {
  createContext,
  useContext,
  type ComponentProps,
  type ReactNode,
} from 'react';

import { Button } from '@kit/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@kit/ui/dropdown-menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@kit/ui/select';

import { ComposerInput, useAgentComposer } from './composer';

type LayoutProps = { className?: string; children?: ReactNode };

export function ComposerBody({ children, className = '' }: LayoutProps) {
  return (
    <div data-slot="composer-body" className={'min-w-0 ' + className}>
      {children ?? <ComposerInput />}
    </div>
  );
}

export function ComposerToolbar({
  children,
  className = '',
  label = 'Message controls',
}: LayoutProps & { label?: string }) {
  return (
    <div
      data-slot="composer-toolbar"
      role="group"
      aria-label={label}
      className={
        'text-muted-foreground mt-1 flex min-w-0 flex-wrap items-center gap-1 text-[13px] dark:text-white/70 ' +
        className
      }
    >
      {children}
    </div>
  );
}

export type ComposerAttachment = {
  id: string;
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
};

export type ComposerAttachmentsProps = {
  items: ReadonlyArray<ComposerAttachment>;
  value: ReadonlyArray<string>;
  onChange: (ids: Array<string>) => void;
  maxItems?: number;
  disabled?: boolean;
  children: ReactNode;
};

function attachmentControls(
  { items, value, onChange, maxItems }: ComposerAttachmentsProps,
  locked: boolean,
) {
  const catalog = new Map(items.map((item) => [item.id, item]));
  const selected = new Set(value);
  const full = maxItems !== undefined && selected.size >= maxItems;

  function canToggle(id: string) {
    const item = catalog.get(id);

    if (locked) {
      return false;
    }

    if (selected.has(id)) {
      return true;
    }

    return !!item && !item.disabled && !full;
  }

  function toggle(id: string) {
    if (!canToggle(id)) {
      return;
    }

    const next = new Set(selected);

    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }

    onChange([...next]);
  }

  return { catalog, selected, canToggle, toggle, locked, full };
}

const AttachmentState = createContext<ReturnType<
  typeof attachmentControls
> | null>(null);

export function useComposerAttachments() {
  const controls = useContext(AttachmentState);

  if (!controls) {
    throw new Error('Mount file controls inside ComposerAttachments.');
  }

  return controls;
}

/** Shared selection and availability rules for the chooser, chips and custom controls. */
export function ComposerAttachments(props: ComposerAttachmentsProps) {
  const { busy, disabled } = useAgentComposer();

  const controls = attachmentControls(
    props,
    busy || !!disabled || !!props.disabled,
  );

  return (
    <AttachmentState.Provider value={controls}>
      {props.children}
    </AttachmentState.Provider>
  );
}

export type ComposerAttachProps = {
  label?: string;
  title?: string;
  limitLabel?: string;
  trigger?: ComponentProps<typeof DropdownMenuTrigger>['render'];
  renderItem?: (item: ComposerAttachment) => ReactNode;
};

export function ComposerAttach({
  label = 'Attach files',
  title = 'Files',
  limitLabel = 'Selection limit reached',
  trigger,
  renderItem,
}: ComposerAttachProps) {
  const { catalog, selected, canToggle, toggle, locked, full } =
    useComposerAttachments();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={label}
        title={label}
        disabled={locked || !catalog.size}
        render={
          trigger ?? (
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="rounded-full"
            />
          )
        }
      >
        <Plus aria-hidden className="size-[18px]" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        side="top"
        sideOffset={8}
        className="w-[min(21rem,85vw)] rounded-2xl p-1.5"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel>{full ? limitLabel : title}</DropdownMenuLabel>
          {Array.from(catalog, ([id, item]) => {
            const custom = renderItem?.(item);

            return (
              <DropdownMenuCheckboxItem
                key={id}
                checked={selected.has(id)}
                label={item.label}
                closeOnClick
                disabled={!canToggle(id)}
                onCheckedChange={() => toggle(id)}
                className="gap-2 rounded-lg px-2 py-2 pe-8"
              >
                {custom === undefined ? (
                  <>
                    {item.icon ?? (
                      <FileCode2
                        aria-hidden
                        className="text-muted-foreground"
                      />
                    )}
                    <span
                      title={item.label}
                      className="truncate font-mono text-xs"
                    >
                      {item.label}
                    </span>
                  </>
                ) : (
                  custom
                )}
              </DropdownMenuCheckboxItem>
            );
          })}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export type ComposerAttachedProps = {
  className?: string;
  unavailable?: string;
  removeLabel?: (label: string) => string;
  renderItem?: (item: ComposerAttachment) => ReactNode;
};

export function ComposerAttached({
  className = '',
  unavailable = 'Unavailable file',
  removeLabel,
  renderItem,
}: ComposerAttachedProps) {
  const { catalog, selected, canToggle, toggle } = useComposerAttachments();

  if (!selected.size) {
    return null;
  }

  return (
    <ul
      data-slot="composer-attached"
      className={
        'flex max-h-32 flex-wrap gap-1.5 overflow-y-auto p-1 ' + className
      }
    >
      {Array.from(selected, (id) => {
        const item = catalog.get(id);
        const name = item?.label ?? unavailable;
        const custom = item && renderItem?.(item);

        return (
          <li
            key={id}
            className="bg-muted/85 text-foreground/85 flex max-w-full min-w-0 items-center gap-1.5 rounded-lg border py-0.5 ps-2 pe-0.5 text-xs dark:border-white/5 dark:bg-white/5"
          >
            {custom === undefined ? (
              <>
                {item?.icon ?? (
                  <FileCode2
                    aria-hidden
                    className="text-muted-foreground size-3.5 shrink-0"
                  />
                )}
                <span className="truncate font-mono" title={name}>
                  {name}
                </span>
              </>
            ) : (
              custom
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={removeLabel?.(name) ?? 'Remove ' + name}
              disabled={!canToggle(id)}
              onClick={() => toggle(id)}
            >
              <X aria-hidden />
            </Button>
          </li>
        );
      })}
    </ul>
  );
}

export type ComposerOption<Id extends string = string> = {
  value: Id;
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
};

export type ComposerSelectProps<Id extends string> = {
  label: string;
  value: Id;
  items: ReadonlyArray<ComposerOption<Id>>;
  onChange: (id: Id) => void;
  disabled?: boolean;
  className?: string;
  renderValue?: (item: ComposerOption<Id>) => ReactNode;
};

export function ComposerSelect<Id extends string>({
  label,
  value,
  items,
  onChange,
  disabled,
  className = '',
  renderValue,
}: ComposerSelectProps<Id>) {
  const session = useAgentComposer();
  const locked = disabled || session.disabled || session.busy;
  const active = items.find((item) => item.value === value);
  const custom = active && renderValue?.(active);

  return (
    <Select
      value={value}
      items={items}
      disabled={locked}
      onValueChange={(next) => {
        const option = items.find((item) => item.value === next);

        if (!locked && option && !option.disabled) {
          onChange(option.value);
        }
      }}
    >
      <SelectTrigger
        size="sm"
        aria-label={label}
        className={
          'hover:bg-foreground/5 hover:text-foreground min-w-0 gap-1 rounded-full border-0 bg-transparent px-1.5 text-[13px] font-medium shadow-none data-[size=sm]:rounded-full dark:bg-transparent dark:hover:bg-white/10 [&>svg:last-child]:size-3.5 [&>svg:last-child]:text-current ' +
          className
        }
      >
        <SelectValue className="flex min-w-0 items-center gap-1.5">
          {custom === undefined ? (
            <>
              {active?.icon}
              <span className="truncate">{active?.label ?? label}</span>
            </>
          ) : (
            custom
          )}
        </SelectValue>
      </SelectTrigger>
      <SelectContent
        alignItemWithTrigger={false}
        side="top"
        align="start"
        sideOffset={8}
        className="w-auto min-w-36 rounded-xl p-1"
      >
        {items.map((item) => (
          <SelectItem
            key={item.value}
            value={item.value}
            disabled={item.disabled}
            className="rounded-lg py-2"
          >
            {item.icon}
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
