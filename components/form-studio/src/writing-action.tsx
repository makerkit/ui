'use client';
import { Plus } from 'lucide-react';
import { useLayoutEffect } from 'react';

import { useStoreValue, useWriting } from './writing-context';
import { controlText, growing, useDraft } from './writing-control';
import { controlKeys, linesFragment } from './writing-keys';

/** The text of a page's button, where respondents will find it. */
export function PageAction({ page }: { page: string }) {
  const session = useWriting();

  const { stored, last } = useStoreValue(({ definition, presentation }) => {
    const last = definition.steps.at(-1)?.id === page;
    const { nextLabel, submitLabel } = presentation.theme;
    return { last, stored: (last ? submitLabel : nextLabel) ?? '' };
  });

  const { text, write } = useDraft(stored);
  useLayoutEffect(() => session.answerWanted());
  const usual = last ? 'Submit' : 'Continue';
  const key = last ? 'submitLabel' : 'nextLabel';

  return (
    <div className="mt-4 mb-6 flex flex-wrap items-center gap-3">
      <span
        data-value={text || usual}
        className={
          growing +
          ' bg-muted text-foreground hover:bg-accent focus-within:bg-accent min-w-20 rounded-lg px-4 py-2 text-center text-sm font-medium'
        }
      >
        <textarea
          rows={1}
          data-part="action"
          aria-label={last ? 'Submit button' : 'Button to the next page'}
          placeholder={usual}
          value={text}
          className={controlText + ' text-center placeholder:text-inherit'}
          onChange={(e) => {
            const next = e.target.value;

            write(next, {
              key: 'action:' + key,
              ref: { page, id: '' },
              path: [key],
              theme({ [key]: _, ...theme }) {
                return next.trim() ? { ...theme, [key]: next } : theme;
              },
            });
          }}
          onKeyDown={(e) => {
            if (!e.nativeEvent.isComposing) {
              controlKeys(session, e);
            }
          }}
        />
      </span>
      {/* On a narrow page the margin only has room beside the caret. */}
      <button
        type="button"
        className="text-muted-foreground hover:text-foreground hover:bg-muted flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm @min-[640px]:hidden"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          session.act((x) =>
            x.insert(linesFragment(session), { page, parent: null }),
          );

          session.slash();
        }}
      >
        <Plus className="size-4" />
        Add a block
      </button>
    </div>
  );
}
