import { ArrowDown } from 'lucide-react';
import { useState } from 'react';

import {
  MessageScrollerButton,
  useMessageScroller,
  useMessageScrollerScrollable,
} from '@kit/ui/message-scroller';

import { useLabels } from './labels';
import type { Message } from './model';

export function Reference({
  parent,
}: {
  parent: Message<unknown> | undefined;
}) {
  const { scrollToMessage } = useMessageScroller();
  const t = useLabels();

  if (!parent) {
    return <span className="text-xs">{t('Original unavailable')}</span>;
  }

  return (
    <button
      type="button"
      className="mb-1 block max-w-full truncate border-s-2 border-current ps-2 text-xs underline"
      onClick={() =>
        scrollToMessage(parent.id, { align: 'center', behavior: 'instant' })
      }
    >
      ↩ {parent.author.name} ·{' '}
      {parent.parts.find((p) => p.type === 'text')?.text ?? t('Attachment')}
    </button>
  );
}

export function Latest({ ids }: { ids: Array<string> }) {
  const t = useLabels();
  const { end } = useMessageScrollerScrollable();
  const last = ids.at(-1);
  const [seen, remember] = useState(last);

  if (!end && seen !== last) {
    remember(last);
  }

  const index = seen ? ids.lastIndexOf(seen) : -1;
  const count = end && index >= 0 ? ids.length - 1 - index : 0;

  return (
    <>
      <span role="status" className="sr-only">
        {count > 0 ? t('{count} new messages', count) : ''}
      </span>
      <MessageScrollerButton
        behavior="instant"
        size="sm"
        aria-label={t('Jump to latest')}
      >
        <ArrowDown />
        {count || ''} {t('Latest')}
      </MessageScrollerButton>
    </>
  );
}
