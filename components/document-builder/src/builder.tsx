'use client';
import { ArrowUp, ArrowDown, Copy, Trash2, Plus } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';
import { Textarea } from '@kit/ui/textarea';

import {
  mergeText,
  moveBlock,
  canMoveBlock,
  resolveFields,
  type DocumentBlock,
  type CustomBlock,
  type DocumentDraft,
  type DocumentValues,
  type MergeField,
  type BlockPolicy,
  type BlockAction,
} from './model';

export interface BlockDefinition<T extends CustomBlock> {
  type: T['type'];
  label: string;
  create: (id: string) => T;
  render: (block: T, values: DocumentValues) => ReactNode;
  edit: (block: T, change: (next: T) => void) => ReactNode;
}
export interface DocumentPreviewProps<T extends CustomBlock = never> {
  value: DocumentDraft<T>;
  values?: DocumentValues;
  fields?: ReadonlyArray<MergeField>;
  registry?: ReadonlyArray<BlockDefinition<T>>;
  renderLayout?: (content: ReactNode, draft: DocumentDraft<T>) => ReactNode;
  translate?: (message: string, count?: number) => string;
  className?: string;
}
export interface DocumentTools<T extends CustomBlock = never> {
  draft: DocumentDraft<T>;
  controls: ReactNode;
  insertions: ReadonlyArray<{
    type: DocumentBlock['kind'] | T['type'];
    label: string;
    insert: () => void;
  }>;
}
export interface DocumentBuilderProps<
  T extends CustomBlock = never,
> extends DocumentPreviewProps<T> {
  onChange: (draft: DocumentDraft<T>) => void;
  disabled?: boolean;
  policy?: BlockPolicy<T>;
  canInsert?: (
    type: DocumentBlock['kind'] | T['type'],
    draft: DocumentDraft<T>,
  ) => boolean;
  renderToolbar?: (tools: DocumentTools<T>) => ReactNode;
  renderInspector?: (context: {
    block: DocumentBlock | T;
    draft: DocumentDraft<T>;
    editable: boolean;
    change?: (next: DocumentBlock | T) => void;
  }) => ReactNode;
}
const kinds = {
  heading: 'Heading',
  paragraph: 'Paragraph',
  quote: 'Quote',
  divider: 'Divider',
};

function english(message: string) {
  return message;
}

function interpolate(message: string, label: string) {
  return message.replace('{block}', () => label);
}

function missing(t: (message: string) => string, type: string) {
  return (
    <p role="alert">
      {t('Unavailable block')}: {type}
    </p>
  );
}

export function DocumentPreview<T extends CustomBlock = never>(
  props: DocumentPreviewProps<T>,
) {
  const {
    value,
    values = {},
    fields = [],
    registry = [],
    translate: t = english,
  } = props;

  const data = resolveFields(values, fields);

  const content = (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">
        {mergeText(value.title, data)}
      </h1>
      {value.blocks.map((block) => {
        if (block.kind === 'custom') {
          const definition = registry.find(
            (entry) => entry.type === block.type,
          );

          return (
            <div key={block.id} data-slot="document-custom-block">
              {definition
                ? definition.render(block, data)
                : missing(t, block.type)}
            </div>
          );
        }

        const text = mergeText(block.text, data);

        switch (block.kind) {
          case 'heading':
            return (
              <h2 key={block.id} className="pt-3 text-xl font-semibold">
                {text}
              </h2>
            );
          case 'divider':
            return <hr key={block.id} />;
          case 'quote':
            return (
              <blockquote
                key={block.id}
                className="border-primary border-l-2 pl-4 italic"
              >
                {text}
              </blockquote>
            );
          default:
            return (
              <p key={block.id} className="leading-7">
                {text}
              </p>
            );
        }
      })}
    </>
  );

  const layout = props.renderLayout?.(content, value);

  return (
    <article
      data-slot="document-preview"
      aria-label={t('Document preview')}
      className={
        'bg-card mx-auto min-h-96 w-full max-w-3xl space-y-5 rounded-lg border p-6 wrap-anywhere whitespace-pre-wrap shadow-sm sm:p-12 print:border-0 print:shadow-none ' +
        (props.className ?? '')
      }
    >
      {layout === undefined ? content : layout}
    </article>
  );
}

export function DocumentBuilder<T extends CustomBlock = never>(
  props: DocumentBuilderProps<T>,
) {
  const {
    value,
    values = {},
    fields = [],
    registry = [],
    onChange,
    disabled = false,
    policy,
    canInsert,
    translate: t = english,
  } = props;

  const [preview, setPreview] = useState(false);
  // A custom editor may retain a callback after its draft or permissions change.
  const isCurrent = useCurrentView(preview ? null : props);
  const [refs] = useState(() => new Map<string, HTMLTextAreaElement>());
  const labels = new Map(Object.keys(values).map((key) => [key, key]));

  for (const field of fields) {
    labels.set(field.key, field.label);
  }

  const knownBlock = (block: DocumentBlock | T) =>
    block.kind !== 'custom' ||
    registry.some((entry) => entry.type === block.type);

  const permitted = (block: DocumentBlock | T, action: BlockAction) =>
    !disabled && (!policy || policy(block, action, value));

  const insertable = (type: DocumentBlock['kind'] | T['type']) =>
    !disabled && (!canInsert || canInsert(type, value));

  function insert(
    create: (id: string) => DocumentBlock | T,
    source?: DocumentBlock | T,
  ) {
    if (
      !isCurrent() ||
      disabled ||
      (source && !permitted(source, 'duplicate'))
    ) {
      return;
    }

    const id = crypto.randomUUID();
    const next = create(id);

    if (!insertable(next.kind === 'custom' ? next.type : next.kind)) {
      return;
    }

    const blocks = [...value.blocks];

    blocks.splice(source ? blocks.indexOf(source) + 1 : blocks.length, 0, {
      ...next,
      id,
    });

    onChange({ ...value, blocks });
    requestAnimationFrame(() => refs.get(id)?.focus());
  }

  function update(block: DocumentBlock | T, next: DocumentBlock | T) {
    if (
      !isCurrent() ||
      !permitted(block, 'edit') ||
      block.kind !== next.kind ||
      block.id !== next.id
    ) {
      return;
    }

    if (
      block.kind === 'custom' &&
      next.kind === 'custom' &&
      block.type !== next.type
    ) {
      return;
    }

    onChange({
      ...value,
      blocks: value.blocks.map((b) => (b.id === block.id ? next : b)),
    });
  }

  const controls = (
    <>
      <span className="text-muted-foreground text-sm">
        {t('{count} blocks', value.blocks.length).replace(
          '{count}',
          String(value.blocks.length),
        )}
      </span>
      <div
        role="group"
        aria-label={t('Document builder')}
        className="bg-muted inline-flex gap-1 rounded-lg p-1"
      >
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="aria-pressed:bg-background aria-pressed:shadow-xs"
          aria-label={preview ? t('Back to editor') : undefined}
          aria-pressed={!preview}
          onClick={() => setPreview(false)}
        >
          {t('Editor')}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="aria-pressed:bg-background aria-pressed:shadow-xs"
          aria-pressed={preview}
          onClick={() => setPreview(true)}
        >
          {t('Preview')}
        </Button>
      </div>
    </>
  );

  const choices = [
    ...(Object.keys(kinds) as Array<DocumentBlock['kind']>).map((kind) => ({
      type: kind,
      label: t(kinds[kind]),
      insert: () => insert((id) => ({ kind, text: '', id })),
    })),
    ...registry.map((definition) => ({
      type: definition.type,
      label: definition.label,
      insert: () => insert(definition.create),
    })),
  ];

  const toolbar = props.renderToolbar?.({
    draft: value,
    controls,
    insertions: preview
      ? []
      : choices.filter((choice) => insertable(choice.type)),
  });

  return (
    <section
      data-slot="document-builder"
      aria-label={t('Document builder')}
      className={'min-w-0 space-y-4 ' + (props.className ?? '')}
    >
      <div
        data-slot="document-toolbar"
        className="flex flex-wrap items-center justify-between gap-2 border-b pb-3"
      >
        {toolbar === undefined ? controls : toolbar}
      </div>
      {preview ? (
        <DocumentPreview {...props} className="" />
      ) : (
        <fieldset
          disabled={disabled}
          className="mx-auto max-w-3xl min-w-0 space-y-4"
        >
          <Input
            aria-label={t('Document title')}
            className="h-12 border-0 px-0 font-semibold shadow-none md:text-2xl"
            placeholder={t('Untitled document')}
            value={value.title}
            onChange={(e) => onChange({ ...value, title: e.target.value })}
          />
          {labels.size > 0 && (
            <div className="text-muted-foreground flex flex-wrap gap-2 text-xs">
              {t('Merge fields')}
              {[...labels].map(([key, label]) => (
                <code key={key} className="bg-muted rounded px-1 wrap-anywhere">
                  {label !== key && label + ' '}
                  {'{{' + key + '}}'}
                </code>
              ))}
            </div>
          )}
          {value.blocks.map((block, index) => {
            const definition =
              block.kind === 'custom'
                ? registry.find((entry) => entry.type === block.type)
                : undefined;

            const name =
              block.kind === 'custom'
                ? (definition?.label ?? block.type)
                : t(kinds[block.kind]);

            const label = name + ' ' + (index + 1);
            const known = block.kind !== 'custom' || !!definition;
            const editable = known && permitted(block, 'edit');

            const duplicate =
              known &&
              permitted(block, 'duplicate') &&
              insertable(block.kind === 'custom' ? block.type : block.kind);

            const remove = known && permitted(block, 'remove');

            function editor() {
              if (block.kind === 'custom') {
                if (!definition) {
                  return missing(t, block.type);
                }

                if (!editable) {
                  return definition.render(
                    block,
                    resolveFields(values, fields),
                  );
                }

                return definition.edit(block, (next) => update(block, next));
              }

              if (block.kind === 'divider') {
                return <hr />;
              }

              return (
                <Textarea
                  ref={(node) => {
                    if (node) {
                      refs.set(block.id, node);
                    } else {
                      refs.delete(block.id);
                    }
                  }}
                  disabled={!editable}
                  aria-label={label}
                  rows={block.kind === 'heading' ? 1 : 3}
                  placeholder={interpolate(
                    t('Write a {block}…'),
                    name.toLowerCase(),
                  )}
                  className={
                    block.kind === 'heading'
                      ? 'min-h-10 font-semibold'
                      : 'min-h-20'
                  }
                  value={block.text}
                  onChange={(e) =>
                    update(block, { ...block, text: e.target.value })
                  }
                />
              );
            }

            return (
              <div
                data-slot="document-block"
                key={block.id}
                className="bg-card space-y-2 rounded-xl border p-3 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="text-muted-foreground text-xs font-medium">
                    {label}
                  </span>
                  <div className="flex">
                    {([-1, 1] as const).map((delta) => {
                      const move =
                        !disabled &&
                        canMoveBlock(
                          value,
                          index,
                          delta,
                          (block) =>
                            knownBlock(block) && permitted(block, 'move'),
                        );

                      return (
                        <Button
                          type="button"
                          key={delta}
                          aria-label={interpolate(
                            t(
                              delta === 1
                                ? 'Move {block} down'
                                : 'Move {block} up',
                            ),
                            label,
                          )}
                          variant="ghost"
                          size="icon"
                          disabled={!move}
                          onClick={() => {
                            if (move) {
                              onChange(moveBlock(value, block.id, delta));
                            }
                          }}
                        >
                          {delta === 1 ? <ArrowDown /> : <ArrowUp />}
                        </Button>
                      );
                    })}
                    <Button
                      type="button"
                      aria-label={interpolate(t('Duplicate {block}'), label)}
                      variant="ghost"
                      size="icon"
                      disabled={!duplicate}
                      onClick={() => insert((id) => ({ ...block, id }), block)}
                    >
                      <Copy />
                    </Button>
                    <Button
                      type="button"
                      aria-label={interpolate(t('Remove {block}'), label)}
                      variant="ghost"
                      size="icon"
                      disabled={!remove}
                      onClick={() => {
                        if (remove) {
                          onChange({
                            ...value,
                            blocks: value.blocks.filter(
                              (b) => b.id !== block.id,
                            ),
                          });
                        }
                      }}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </div>
                {editor()}
                {props.renderInspector?.({
                  block,
                  draft: value,
                  editable,
                  ...(editable
                    ? {
                        change: (next: DocumentBlock | T) =>
                          update(block, next),
                      }
                    : {}),
                })}
              </div>
            );
          })}
          <div data-slot="document-insert" className="flex flex-wrap gap-2">
            {choices.map((choice) => (
              <Button
                type="button"
                size="sm"
                key={choice.type}
                variant="outline"
                disabled={!insertable(choice.type)}
                onClick={choice.insert}
              >
                <Plus />
                {choice.label}
              </Button>
            ))}
          </div>
        </fieldset>
      )}
    </section>
  );
}

// A renderer can retain an action after its view was replaced or closed.
function useCurrentView(view: object | null) {
  const current = useRef<object | null>(null);

  useLayoutEffect(() => {
    current.current = view;

    return () => {
      current.current = null;
    };
  }, [view]);

  return () => view !== null && current.current === view;
}
