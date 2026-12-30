'use client';
import {
  $isLinkNode,
  $createLinkNode,
  TOGGLE_LINK_COMMAND,
} from '@lexical/link';
import { $findMatchingParent } from '@lexical/utils';
import {
  $getRoot,
  $getSelection,
  $isRangeSelection,
  $setSelection,
  $createTextNode,
  type LexicalEditor,
  type RangeSelection,
} from 'lexical';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';

import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@kit/ui/popover';

import { safeHref, type LinkPolicy } from './model';
import type { Translate } from './types';

/** Put the popover's anchor over the selected words, in the coordinates of the
 * box it is positioned in, which may be scrolled or scaled. */
function coverSelection(anchor: HTMLElement, editor: LexicalEditor) {
  const range = window.getSelection();
  const root = editor.getRootElement();
  const parent = anchor.offsetParent as HTMLElement | null;

  if (!parent || !range?.rangeCount || !root?.contains(range.anchorNode)) {
    return;
  }

  const own = range.getRangeAt(0);
  const words = own.getClientRects()[0] ?? own.getBoundingClientRect();

  // An empty line has no rectangle of its own.
  const { left, bottom } = words.height
    ? words
    : (
        own.startContainer as HTMLElement
      ).parentElement!.getBoundingClientRect();

  const box = parent.getBoundingClientRect();
  const scale = box.width / parent.offsetWidth || 1;

  Object.assign(anchor.style, {
    left: (left - box.left) / scale + parent.scrollLeft + 'px',
    top: (bottom - box.top) / scale + parent.scrollTop + 'px',
    bottom: 'auto',
  });
}

/** The popover moves the focus a moment later. A key pressed before that would
 * replace the words to link. */
function focusNow(input: HTMLInputElement | null) {
  input?.focus({ preventScroll: true });
}

/** An address as people type it, without the part in front of it. */
function typedHref(typed: string, policy?: LinkPolicy) {
  const href = safeHref(typed, policy);

  if (href) {
    return href;
  }

  const address = typed.trim();

  if (/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(address)) {
    return safeHref('mailto:' + address, policy);
  }

  return /^(?:[\p{L}\d-]+\.)+\p{L}{2,}(?:[:/?#]\S*)?$/u.test(address)
    ? safeHref('https://' + address, policy)
    : null;
}

export function LinkEditor({
  editor,
  open,
  setOpen,
  t,
  policy,
  pick,
}: {
  editor: LexicalEditor;
  open: boolean;
  setOpen: (v: boolean) => void;
  t: Translate;
  policy?: LinkPolicy | undefined;
  pick?: (() => Promise<string | null>) | undefined;
}) {
  const saved = useRef<RangeSelection | null>(null);
  const anchor = useRef<HTMLButtonElement>(null);
  const address = useRef<HTMLInputElement>(null);

  const arrive = useCallback((input: HTMLInputElement | null) => {
    address.current = input;
    focusNow(input);
  }, []);

  const [url, change] = useState(''),
    [text, label] = useState(''),
    [invalid, fail] = useState(false),
    [active, linked] = useState(false);

  useLayoutEffect(() => {
    if (!open) {
      return;
    }

    if (anchor.current) {
      coverSelection(anchor.current, editor);
    }

    editor.getEditorState().read(() => {
      const s = $getSelection();
      saved.current = $isRangeSelection(s) ? s.clone() : null;

      const link = $isRangeSelection(s)
        ? $findMatchingParent(s.anchor.getNode(), $isLinkNode)
        : null;

      linked(!!link);
      change(link?.getURL() ?? '');
      label(link?.getTextContent() ?? s?.getTextContent() ?? '');
      fail(false);
    });

    // Still there while it fades out.
    focusNow(address.current);
  }, [editor, open]);

  function finish(mode: 'apply' | 'remove' | 'cancel') {
    const href = typedHref(url, policy);

    if (mode === 'apply' && !href) {
      fail(true);
      return;
    }

    editor.update(() => {
      const s = saved.current;

      if (s) {
        $setSelection(s.clone());
      }

      if (mode === 'cancel') {
        return;
      }

      const selection = $getSelection() ?? $getRoot().selectEnd();

      if (!$isRangeSelection(selection)) {
        return;
      }

      const link = $findMatchingParent(selection.anchor.getNode(), $isLinkNode);

      if (mode === 'remove') {
        editor.dispatchCommand(TOGGLE_LINK_COMMAND, null);
        return;
      }

      if (link) {
        link.setURL(href!);

        if (text && text !== link.getTextContent()) {
          link.clear().append($createTextNode(text));
        }
      } else if (
        selection.isCollapsed() ||
        text !== selection.getTextContent()
      ) {
        selection.insertNodes([
          $createLinkNode(href!).append($createTextNode(text || href!)),
        ]);
      } else {
        editor.dispatchCommand(TOGGLE_LINK_COMMAND, href!);
      }
    });

    setOpen(false);
    editor.focus();
  }

  return (
    <Popover
      open={open}
      onOpenChange={(v) => {
        if (!v) {
          finish('cancel');
        }
      }}
    >
      <PopoverTrigger
        ref={anchor}
        tabIndex={-1}
        aria-hidden
        className="pointer-events-none absolute bottom-1 left-4 size-px opacity-0"
        type="button"
      />
      <PopoverContent
        align="start"
        finalFocus={false}
        aria-label={t('Edit link')}
        className="max-w-[calc(100vw-1rem)]"
        onKeyDown={(e) => {
          if (
            e.key === 'Enter' &&
            !e.nativeEvent.isComposing &&
            e.target instanceof HTMLInputElement
          ) {
            e.preventDefault();
            finish('apply');
          }
        }}
      >
        <Input
          ref={arrive}
          aria-label={t('Link URL')}
          placeholder="https://"
          value={url}
          onChange={(e) => change(e.target.value)}
          aria-invalid={invalid}
        />
        <Input
          aria-label={t('Display text')}
          placeholder={t('Display text')}
          value={text}
          onChange={(e) => label(e.target.value)}
        />
        {invalid && <span role="alert">{t('Invalid link')}</span>}
        <div className="flex flex-wrap items-center gap-1">
          {typedHref(url, policy) && (
            <a
              className="px-1 underline"
              href={typedHref(url, policy)!}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t('Open')}
            </a>
          )}
          {pick && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() =>
                void pick()
                  .then((v) => v && change(v))
                  .catch(() => fail(true))
              }
            >
              {t('Browse')}
            </Button>
          )}
          {active && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => finish('remove')}
            >
              {t('Remove')}
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            className="ms-auto"
            onClick={() => finish('apply')}
          >
            {t('Apply')}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
