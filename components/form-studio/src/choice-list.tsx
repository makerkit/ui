'use client';
import { ArrowDown, ArrowUp, Copy, Ellipsis, Plus, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { move } from '@kit/forms/model';
import { Button } from '@kit/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@kit/ui/dropdown-menu';
import { Input } from '@kit/ui/input';
import { Textarea } from '@kit/ui/textarea';

import { quote } from './dependencies';
import { plainLabel } from './labels';
import { title, uid, type FlowDefinition } from './model';
import { StudioSelect } from './picker';
import type { Options } from './question-inspector';

/** A visible name above its control. */
export function Named({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="grid min-w-0 gap-1.5 text-xs font-normal">
      {label}
      {children}
    </label>
  );
}

/** Selects carry their own name, so the visible one is not read twice. */
export function NamedSelect(props: Parameters<typeof StudioSelect>[0]) {
  return (
    <div className="grid min-w-0 gap-1.5 text-xs">
      <span aria-hidden>{props.label}</span>
      <StudioSelect {...props} />
    </div>
  );
}

/** Where a rule lives, by the names on the page and never by its path. */
export function ownerName(
  d: FlowDefinition,
  source: ReadonlyArray<string | number>,
) {
  const step = source[0] === 'steps' ? d.steps[Number(source[1])] : undefined;

  if (!step) {
    return 'The scoring or an ending';
  }

  const field =
    source[2] === 'fields' ? step.fields[Number(source[3])] : undefined;

  return field
    ? quote(plainLabel(d, field.label))
    : 'The page ' + quote(title(step, d), 'without a name');
}

export function ChoiceList({
  options,
  change,
  references,
}: {
  options: Options;
  change: (options: Options) => void;
  references?: ((index: number) => Array<string>) | undefined;
}) {
  const [bulk, set] = useState<string>();
  const [used, warn] = useState('');

  const add = (names: Array<string>) =>
    change([
      ...options,
      ...names.map((label) => ({ label, id: uid('option') })),
    ]);

  const swap = (from: number, to: number) => change(move(options, from, to));

  return (
    <div role="group" aria-label="Choices" className="grid min-w-0 gap-1.5">
      <span className="text-xs">Choices</span>
      {options.map((o, i) => (
        <div className="flex min-w-0 items-center gap-1" key={o.id}>
          <Input
            value={o.label}
            aria-label={'Option ' + (i + 1)}
            className="min-w-0 flex-1"
            onChange={(e) =>
              change(
                options.map((x) =>
                  x === o ? { ...o, label: e.target.value } : x,
                ),
              )
            }
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || e.nativeEvent.isComposing) {
                return;
              }

              e.preventDefault();
              add(['New option']);
            }}
          />
          <DropdownMenu>
            <DropdownMenuTrigger
              type="button"
              aria-label={'Actions for option ' + (i + 1)}
              className="text-muted-foreground hover:bg-muted hover:text-foreground grid size-8 shrink-0 place-items-center rounded-md focus-visible:outline-2 focus-visible:outline-indigo-500"
            >
              <Ellipsis size={15} />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem disabled={!i} onClick={() => swap(i, i - 1)}>
                <ArrowUp />
                Move up
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={!options[i + 1]}
                onClick={() => swap(i, i + 1)}
              >
                <ArrowDown />
                Move down
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() =>
                  change(
                    options.toSpliced(i + 1, 0, { ...o, id: uid('option') }),
                  )
                }
              >
                <Copy />
                Duplicate
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={options.length <= 2}
                onClick={() => {
                  const uses = references?.(i) ?? [];

                  if (uses.length) {
                    return warn(
                      quote(o.label, 'This choice') +
                        ' is used by ' +
                        uses.join(', ') +
                        '. Change that first.',
                    );
                  }

                  warn('');
                  change(options.filter((x) => x !== o));
                }}
              >
                <Trash2 />
                Remove
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ))}
      {used && (
        <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">
          {used}
        </p>
      )}
      <div className="flex gap-1">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => add(['New option'])}
        >
          <Plus />
          Add choice
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          aria-expanded={bulk !== undefined}
          onClick={() => set(bulk === undefined ? '' : undefined)}
        >
          Paste a list
        </Button>
      </div>
      {bulk !== undefined && (
        <div className="grid gap-1.5">
          <Textarea
            aria-label="One choice per line"
            placeholder="One choice per line"
            value={bulk}
            onChange={(e) => set(e.target.value)}
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!bulk.trim()}
            onClick={() => {
              add(
                bulk
                  .split(/\n/)
                  .map((line) => line.trim())
                  .filter(Boolean),
              );

              set(undefined);
            }}
          >
            Add these choices
          </Button>
        </div>
      )}
    </div>
  );
}

/** What a developer needs to know about each choice. */
export function ChoiceDetails({
  options,
  change,
  rename,
}: {
  options: Options;
  change: (options: Options) => void;
  rename: (from: string, to: string) => void;
}) {
  const [chosen, choose] = useState(options[0]?.id);
  const o = options.find((x) => x.id === chosen) ?? options[0];

  if (!o) {
    return null;
  }

  const image = (assetId: string, alt: string) => {
    const { image: _, ...base } = o;

    change(
      options.map((x) =>
        x === o ? { ...base, ...(assetId && { image: { assetId, alt } }) } : x,
      ),
    );
  };

  return (
    <>
      <NamedSelect
        label="Details of choice"
        value={o.id}
        choices={options.map((x) => ({ value: x.id, label: x.label }))}
        onChange={choose}
      />
      <Named label="Choice ID">
        <Input
          key={'id' + o.id}
          defaultValue={o.id}
          onBlur={(e) => {
            const id = e.target.value.trim();

            if (!id || id === o.id) {
              return void (e.target.value = o.id);
            }

            choose(id);
            rename(o.id, id);
          }}
        />
      </Named>
      <Named label="Image asset ID">
        <Input
          key={'image' + o.id + o.image?.assetId}
          defaultValue={o.image?.assetId ?? ''}
          onBlur={(e) => {
            const id = e.target.value.trim();

            if (id !== (o.image?.assetId ?? '')) {
              image(id, o.image?.alt ?? o.label);
            }
          }}
        />
      </Named>
      {o.image && (
        <Named label="Image description">
          <Input
            key={'alt' + o.id + o.image.alt}
            defaultValue={o.image.alt}
            onBlur={(e) => {
              if (e.target.value !== o.image!.alt) {
                image(o.image!.assetId, e.target.value);
              }
            }}
          />
        </Named>
      )}
    </>
  );
}
