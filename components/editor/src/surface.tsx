import { LinkNode } from '@lexical/link';
import { registerMarkdownShortcuts } from '@lexical/markdown';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { ContentEditable } from '@lexical/react/LexicalContentEditable';
import { mergeRegister } from '@lexical/utils';
import {
  $getSelection,
  $getRoot,
  $isRangeSelection,
  KEY_ENTER_COMMAND,
  COMMAND_PRIORITY_HIGH,
  KEY_DOWN_COMMAND,
  COMMAND_PRIORITY_CRITICAL,
} from 'lexical';
import {
  ArrowUp,
  ImagePlus,
  LoaderCircle,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import {
  lazy,
  Suspense,
  useEffect,
  useId,
  useRef,
  useState,
  createElement,
  useLayoutEffect,
  useCallback,
} from 'react';

import { Button } from '@kit/ui/button';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupText,
} from '@kit/ui/input-group';

import { registerClipboard } from './clipboard';
import { CharacterCount } from './count';
import { useDraft } from './draft';
import type { FileHandle } from './files';
import { safeHref, type EditorDocument } from './model';
import { useSubmit } from './submit';
import {
  EditorToolbar,
  FloatingToolbar,
  LinkEditor,
  blockCommands,
} from './toolbar';
import { transforms } from './transforms';
import { typography } from './tree';
import type { SurfaceProps, EditorActions } from './types';
const Suggestions = lazy(() => import('./suggestions'));
const Files = lazy(() => import('./files'));
const Images = lazy(() => import('./images'));
const identity = (s: string) => s;
export function Surface(
  p: SurfaceProps & { initial: EditorDocument; reset: () => void },
) {
  const [editor] = useLexicalComposerContext();
  const files = useRef<FileHandle>(null);
  const [fileKeys, attached] = useState('');
  const [expanded, expand] = useState(false);
  const [link, open] = useState(false);
  const [image, show] = useState(false);
  const [format, toggle] = useState(false);
  const menu = useRef(false);

  const setMenu = useCallback((active: boolean) => {
    menu.current = active;
  }, []);

  const id = useId();
  const t = p.translate ?? identity;
  const composer = !!p.onSubmit;
  const locked = !!(p.disabled || p.readOnly);
  const draft = useDraft(editor, p);
  const over = p.maxLength !== undefined && draft.length > p.maxLength;

  const submission = useSubmit(p, draft, {
    files,
    fileKeys,
    blocked:
      locked ||
      image ||
      !!p.error ||
      draft.invalid ||
      over ||
      (draft.empty && !fileKeys) ||
      !!draft.remote,
  });

  const frozen = submission.pending || submission.status === 'unknown';

  const validationMessage = () => {
    if (draft.invalid) {
      return t('Invalid or unsupported content');
    }

    if (over) {
      return t('Character limit exceeded');
    }

    if (submission.status === 'failed') {
      return t('Could not send. Review your draft and retry.');
    }

    if (submission.status === 'unknown') {
      return t('Delivery unknown. Check the server before retrying.');
    }

    return '';
  };

  const error = p.error || validationMessage();

  const live = useRef({ p, submission });

  useLayoutEffect(() => {
    live.current = { p, submission };
  });

  useEffect(() => editor.setEditable(!locked), [editor, locked]);

  useEffect(() => {
    const form = editor.getRootElement()?.closest('form');

    const reset = () => {
      const { p, submission } = live.current;
      // A native reset must not discard an outstanding delivery. Only a
      // deliberate scope or resetKey change can replace that session.
      if (!submission.pending && submission.status !== 'unknown') {
        p.reset();
      }
    };

    form?.addEventListener('reset', reset);
    const initial = live.current.p;

    if (initial.autoFocus && !initial.disabled && !initial.readOnly) {
      editor.focus();
    }

    initial.onReady?.(editor);

    return mergeRegister(
      () => form?.removeEventListener('reset', reset),
      registerMarkdownShortcuts(editor, transforms(!!initial.codeBlocks)),
      editor.registerNodeTransform(LinkNode, (node) => {
        if (!safeHref(node.getURL(), live.current.p.links)) {
          for (const child of node.getChildren()) {
            node.insertBefore(child);
          }

          node.remove();
        }
      }),
      editor.registerCommand(
        KEY_DOWN_COMMAND,
        (e) => {
          if (e.isComposing || editor.isComposing() || e.keyCode === 229) {
            return e.key === 'Enter';
          }

          if (
            (e.ctrlKey || e.metaKey) &&
            e.key.toLowerCase() === 'k' &&
            editor.isEditable()
          ) {
            e.preventDefault();
            open(true);
            return true;
          }

          return false;
        },
        COMMAND_PRIORITY_CRITICAL,
      ),
      editor.registerCommand(
        KEY_ENTER_COMMAND,
        (e) => {
          const { p, submission } = live.current;

          if (
            !p.onSubmit ||
            !e ||
            e.shiftKey ||
            e.isComposing ||
            editor.isComposing() ||
            e.keyCode === 229
          ) {
            return false;
          }

          if (!e.metaKey && !e.ctrlKey && p.keyboard !== 'message') {
            return false;
          }

          e.preventDefault();

          if (!menu.current) {
            void submission.submit();
          }

          return true;
        },
        COMMAND_PRIORITY_HIGH,
      ),
    );
  }, [editor]);

  useEffect(
    () =>
      registerClipboard(editor, p, (items) => {
        if (!frozen) {
          files.current?.add(items);
        }
      }),
    [editor, p, frozen],
  );

  const actions: EditorActions = {
    editor,
    openLink: () => open(true),
    insertText: (text) =>
      editor.update(() => {
        const selection = $getSelection();

        if ($isRangeSelection(selection)) {
          selection.insertText(text);
        } else {
          $getRoot().selectEnd().insertText(text);
        }
      }),
  };

  const editorMode = () => {
    if (composer) {
      return 'none';
    }

    if (p.preset === 'document') {
      return 'fixed';
    }

    return 'floating';
  };

  const toolbar = p.toolbar ?? editorMode();

  const controls = {
    ...actions,
    t,
    code: !!p.codeBlocks,
    ...(p.images ? { openImage: () => show(true) } : {}),
  };

  function slashCommands() {
    if (!p.commands) {
      return [];
    }

    const defaults = blockCommands(controls);

    return [
      ...(p.configureBlockCommands?.(defaults) ?? defaults),
      ...p.commands,
    ];
  }

  const placeholder =
    p.placeholder ?? t(composer ? 'Write a comment…' : 'Start writing…');

  const minimumHeight = () => {
    if (composer) {
      return 46;
    }

    if (p.preset === 'document') {
      return 360;
    }

    return 120;
  };

  return (
    <div
      data-slot={composer ? 'composer' : 'rich-text-editor'}
      className={
        (expanded
          ? 'bg-background fixed inset-0 z-50 overflow-auto p-3 md:p-12 '
          : 'relative min-w-0 ') + (p.className ?? '')
      }
      onKeyDown={(e) => {
        if (expanded && e.key === 'Escape' && !e.defaultPrevented) {
          e.stopPropagation();
          expand(false);
        }
      }}
    >
      <InputGroup
        data-disabled={p.disabled}
        className={
          'dark:has-disabled:bg-input/30 h-auto flex-col items-stretch has-disabled:bg-transparent has-disabled:opacity-100 ' +
          (p.disabled ? 'opacity-60' : '')
        }
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('Files')) {
            e.preventDefault();
          }
        }}
        onDrop={(e) => {
          if (!e.defaultPrevented && e.dataTransfer.files.length) {
            e.preventDefault();

            if (!locked && !frozen) {
              files.current?.add(Array.from(e.dataTransfer.files));
            }
          }
        }}
      >
        {!locked && (
          <div
            data-slot="editor-toolbar"
            className="flex w-full flex-wrap items-center"
          >
            {(toolbar === 'fixed' ||
              toolbar === 'both' ||
              (p.toolbar !== 'none' && format)) && (
              <EditorToolbar {...controls} compact={composer} />
            )}
            {typeof toolbar === 'function' && createElement(toolbar, actions)}
            {!composer && p.actions?.(actions)}
            {!composer && toolbar === 'floating' && p.images && (
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label={t('Image')}
                className="ms-auto me-1 mt-1"
                onClick={() => show(true)}
              >
                <ImagePlus />
              </Button>
            )}
            {!composer && (toolbar === 'fixed' || toolbar === 'both') && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="ms-auto me-1"
                aria-label={t(expanded ? 'Collapse' : 'Expand')}
                onClick={() => expand(!expanded)}
              >
                {expanded ? <Minimize2 /> : <Maximize2 />}
              </Button>
            )}
          </div>
        )}
        <div data-slot="editor-content" className="relative w-full min-w-0">
          <ContentEditable
            id={p.id ?? id}
            aria-label={p.label ?? placeholder}
            data-slot="input-group-control"
            aria-placeholder={placeholder}
            aria-invalid={!!error}
            aria-describedby={
              [p.describedBy, error ? id + '-error' : '']
                .filter(Boolean)
                .join(' ') || undefined
            }
            aria-multiline
            aria-readonly={locked}
            aria-disabled={p.disabled}
            tabIndex={p.disabled ? -1 : 0}
            className={
              typography +
              ' w-full overflow-y-auto px-3 py-2.5 outline-none ' +
              (p.preset === 'document'
                ? 'space-y-3 px-5 text-base'
                : 'space-y-1 text-sm')
            }
            style={{
              minHeight: expanded ? '75vh' : (p.minHeight ?? minimumHeight()),
              maxHeight: expanded
                ? 'none'
                : (p.maxHeight ?? (composer ? 240 : 560)),
            }}
            placeholder={
              <div
                aria-hidden
                className="text-muted-foreground pointer-events-none absolute inset-x-3 top-2.5 truncate text-sm leading-relaxed"
              >
                {placeholder}
              </div>
            }
          />
        </div>
        {/* Share the editor's loading boundary so the first keystroke reaches
            Lexical's suggestion listener even on a cold chunk load. */}
        {!locked && (p.mentions || p.commands) && (
          <Suggestions
            renderSuggestion={p.renderSuggestion}
            matchesCommand={p.matchesCommand}
            sources={p.mentions}
            trigger={p.commandTrigger ?? '/'}
            commands={slashCommands()}
            slash={!!p.commands}
            menu={setMenu}
            t={t}
          />
        )}
        {!locked && (
          <Suspense fallback={null}>
            {(toolbar === 'floating' ||
              toolbar === 'both' ||
              (composer && p.toolbar !== 'none')) && (
              <FloatingToolbar {...controls}>
                {p.selectionActions?.(actions)}
              </FloatingToolbar>
            )}
            {p.images && image && (
              <Images options={p.images} close={() => show(false)} t={t} />
            )}
          </Suspense>
        )}
        {composer && !locked && (
          <InputGroupAddon
            align="block-end"
            className="flex-wrap gap-1 px-2"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                editor.focus();
              }
            }}
          >
            {p.toolbar !== 'none' && (
              <InputGroupButton
                aria-label={t('Formatting')}
                aria-pressed={format}
                className="aria-pressed:bg-muted font-serif text-base"
                size="icon-sm"
                onClick={() => toggle(!format)}
              >
                Aa
              </InputGroupButton>
            )}
            {p.mentions && (
              <InputGroupButton
                size="icon-sm"
                aria-label={t('Mention')}
                onClick={() =>
                  actions.insertText(
                    (Array.isArray(p.mentions)
                      ? p.mentions[0]?.trigger
                      : (p.mentions as import('./types').MentionSource)
                          .trigger) ?? '@',
                  )
                }
              >
                @
              </InputGroupButton>
            )}
            {p.images && (
              <InputGroupButton
                size="icon-sm"
                aria-label={t('Image')}
                onClick={() => show(true)}
              >
                <ImagePlus />
              </InputGroupButton>
            )}
            {p.attachments && (
              <Suspense fallback={null}>
                <Files
                  ref={files}
                  options={p.attachments}
                  frozen={frozen}
                  attached={attached}
                  t={t}
                />
              </Suspense>
            )}
            {p.actions?.(actions)}
            <div
              data-slot="composer-actions"
              className="ms-auto flex items-center gap-2"
            >
              {p.maxLength !== undefined && p.showCount !== false && (
                <InputGroupText>
                  <CharacterCount
                    length={draft.length}
                    maxLength={p.maxLength}
                    warningAt={p.warningAt}
                  />
                </InputGroupText>
              )}
              {p.onCancel && (
                <InputGroupButton disabled={frozen} onClick={p.onCancel}>
                  {t('Cancel')}
                </InputGroupButton>
              )}
              {p.renderSubmit ? (
                p.renderSubmit(submission)
              ) : (
                <InputGroupButton
                  variant="default"
                  size={p.submitLabel ? 'sm' : 'icon-sm'}
                  aria-label={p.submitLabel ?? t('Send')}
                  title={t(
                    p.keyboard === 'message'
                      ? 'Enter to send'
                      : 'Ctrl / ⌘ + Enter to send',
                  )}
                  disabled={submission.disabled}
                  onClick={() => void submission.submit()}
                >
                  {submission.pending ? (
                    <LoaderCircle className="motion-safe:animate-spin" />
                  ) : (
                    <ArrowUp />
                  )}
                  {p.submitLabel}
                </InputGroupButton>
              )}
            </div>
          </InputGroupAddon>
        )}
        {!locked && (
          <LinkEditor
            editor={editor}
            open={link}
            setOpen={open}
            t={t}
            policy={p.links}
            pick={p.pickLink}
          />
        )}
      </InputGroup>
      {!composer && p.maxLength !== undefined && p.showCount !== false && (
        <CharacterCount
          length={draft.length}
          maxLength={p.maxLength}
          warningAt={p.warningAt}
        />
      )}
      {p.name && (
        <input
          type="hidden"
          name={p.name}
          disabled={p.disabled || draft.invalid || over}
          value={JSON.stringify(draft.doc)}
        />
      )}
      {error && (
        <p
          role="alert"
          id={id + '-error'}
          className="text-destructive mt-1 text-sm"
        >
          {error}
        </p>
      )}
      {draft.remote && (
        <div
          role="status"
          className="flex flex-wrap items-center gap-2 text-sm"
        >
          {t('New version available')}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={draft.keep}
          >
            {t('Keep draft')}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={frozen}
            onClick={() => draft.remote && draft.replace(draft.remote)}
          >
            {t('Load new version')}
          </Button>
        </div>
      )}
      {p.children}
    </div>
  );
}
