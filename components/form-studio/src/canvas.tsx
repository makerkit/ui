'use client';
import { ArrowRight, Plus } from 'lucide-react';
import { useContext, useState } from 'react';

import {
  FormCover,
  FormProgress,
  FormSurface,
  Paint,
  ink,
  paper,
} from '@kit/forms';
import { continuesByTap } from '@kit/forms/model';
import { Button } from '@kit/ui/button';

import { CanvasTree } from './canvas-tree';
import { PreviewState } from './design';
import { InlineWriter, RichBlock } from './editing';
import { InsertButton } from './insert-menu';
import { Mirror } from './mirror';
import { type Studio, type StudioFieldScope, studioFieldsAt } from './model';
import { QUIET, QUIET_TITLE } from './naming';
import { FieldMenu } from './palette';
import { FormBlock } from './question';
import { EMPTY } from './stage';
import { documentPage } from './studio-document';

export function Fields({
  studio: s,
  scope,
}: {
  studio: Studio;
  scope: StudioFieldScope;
}) {
  const mirror = useContext(Mirror);
  const fields = studioFieldsAt(s.definition, scope);
  const byId = new Map(fields.map((f) => [f.id, f]));

  const question = (id: string, order: Array<string>) => {
    const field = byId.get(id);

    return (
      field && (
        <FormBlock
          key={id}
          studio={s}
          field={field}
          target={{ ...scope, fieldId: id }}
          order={order}
          nested={
            field.type === 'repeat' && (
              <Fields
                studio={s}
                scope={{
                  stepId: s.step.id,
                  groups: [...(scope.groups ?? []), id],
                }}
              />
            )
          }
        />
      )
    );
  };

  if (scope.groups) {
    const order = fields.map((f) => f.id);

    return (
      <>
        {order.map((id) => question(id, order))}
        {!mirror && <FieldMenu studio={s} destination={scope} last />}
      </>
    );
  }

  const page = documentPage(s.step, s.presentation);

  const order = page.layout.flatMap((n) =>
    n.type === 'field' ? [n.field] : [],
  );

  return (
    <CanvasTree
      studio={s}
      render={(index) => {
        const node = page.layout[index]!;

        if (node.type === 'field') {
          return question(node.field, order);
        }

        return (
          <RichBlock
            studio={s}
            node={page.at.get(index)!}
            type={node.type}
            text={node.text}
            index={index}
          />
        );
      }}
    />
  );
}
export function FormCanvas({ studio: s }: { studio: Studio }) {
  const mirror = useContext(Mirror);
  const t = s.presentation.theme;
  const { state } = useContext(PreviewState);

  const empty = !documentPage(s.step, s.presentation).roots.length;

  const next =
    s.definition.steps.indexOf(s.step) < s.definition.steps.length - 1;

  const [editCaption, edit] = useState(false);

  if (editCaption && s.layer !== 'action') {
    edit(false);
  }

  // Respondents tap an answer instead, and see it when they come back.
  const quiet = continuesByTap(
    s.step.fields,
    (f) => s.presentation.appearance[JSON.stringify([f.id])],
  );

  const caption = next ? t.nextLabel || 'Continue' : t.submitLabel || 'Submit';

  return (
    <>
      <article
        aria-label={mirror ? undefined : 'Form canvas'}
        {...(!mirror && { 'data-stage': '', 'data-page': s.step.id })}
        // The older drag-to-select in editing.tsx skips edit actions.
        data-edit-action=""
        style={ink(t)}
        className={
          paper(t) +
          ' @container border border-black/[.09] shadow-[0_2px_4px_#17203d06,0_8px_24px_#17203d06] dark:border-white/10'
        }
      >
        <FormCover cover={t.cover} />
        <FormSurface theme={t}>
          {!t.hideProgress && s.definition.steps.length > 1 && (
            <div>
              <FormProgress
                position={s.definition.steps.indexOf(s.step) + 1}
                total={s.definition.steps.length}
              />
            </div>
          )}
          {/* Where a drag preview puts the first block of an empty page. */}
          <span hidden data-page-host="" />
          <Fields studio={s} scope={{ stepId: s.step.id }} />
          {empty && (
            <div data-preview-empty="" className={EMPTY}>
              {!mirror && (
                <InsertButton
                  studio={s}
                  to={() => ({ page: s.step.id, parent: null })}
                  label="Add the first block"
                  className="hover:bg-muted text-muted-foreground hover:text-foreground flex h-8 items-center gap-1.5 rounded-md px-2 text-sm"
                >
                  <Plus size={14} /> Add a block
                </InsertButton>
              )}
            </div>
          )}
          <div
            className={'flex' + (quiet ? QUIET : '')}
            title={quiet ? QUIET_TITLE : undefined}
          >
            <Paint
              part="action"
              skin={t.button}
              preview={s.layer === 'action' ? state : undefined}
            >
              {!mirror && editCaption && s.layer === 'action' ? (
                <div
                  data-action=""
                  className={
                    'bg-primary text-primary-foreground flex min-h-10 items-center justify-center gap-2 rounded-lg px-5 text-sm font-medium ' +
                    (t.fullButton ? 'w-full' : 'ms-auto')
                  }
                >
                  <input
                    autoFocus
                    aria-label="Action text"
                    className="field-sizing-content max-w-full min-w-14 bg-transparent text-center outline-none"
                    onFocus={(e) => e.target.select()}
                    defaultValue={caption}
                    onChange={(e) =>
                      s.style({
                        ...s.presentation,
                        theme: {
                          ...t,
                          [next ? 'nextLabel' : 'submitLabel']: e.target.value,
                        },
                      })
                    }
                    onBlur={() => edit(false)}
                    onKeyDown={(e) => {
                      if (['Escape', 'Enter'].includes(e.key)) {
                        e.currentTarget.blur();
                      }
                    }}
                  />
                  <ArrowRight size={16} />
                </div>
              ) : (
                <Button
                  type="button"
                  tabIndex={mirror ? -1 : 0}
                  data-action=""
                  aria-label={
                    mirror ? undefined : caption + ' · Edit action button'
                  }
                  className={
                    'bg-primary text-primary-foreground flex min-h-10 items-center justify-center gap-2 rounded-lg px-5 text-sm font-medium ' +
                    (t.fullButton ? 'w-full' : 'ms-auto')
                  }
                  onClick={() => {
                    s.action?.();
                    edit(true);
                  }}
                >
                  {caption}
                  <ArrowRight size={16} />
                </Button>
              )}
            </Paint>
          </div>
        </FormSurface>
      </article>
      {!mirror && !empty && (
        <div className="px-4 pt-3 opacity-0 transition-opacity group-hover/board:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100">
          <InlineWriter studio={s} tail />
        </div>
      )}
    </>
  );
}
