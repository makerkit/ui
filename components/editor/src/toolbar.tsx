'use client';
import {
  autoUpdate,
  computePosition,
  flip,
  shift,
  offset,
  inline,
} from '@floating-ui/dom';
import { $createCodeNode, $isCodeNode } from '@lexical/code-core';
import { INSERT_HORIZONTAL_RULE_COMMAND } from '@lexical/extension';
import { $isLinkNode } from '@lexical/link';
import {
  $isListNode,
  INSERT_CHECK_LIST_COMMAND,
  INSERT_ORDERED_LIST_COMMAND,
  INSERT_UNORDERED_LIST_COMMAND,
  REMOVE_LIST_COMMAND,
} from '@lexical/list';
import {
  $createHeadingNode,
  $createQuoteNode,
  $isHeadingNode,
  $isQuoteNode,
} from '@lexical/rich-text';
import { $setBlocksType } from '@lexical/selection';
import { $findMatchingParent, mergeRegister } from '@lexical/utils';
import {
  $createParagraphNode,
  $getRoot,
  $getSelection,
  $isRangeSelection,
  CAN_REDO_COMMAND,
  CAN_UNDO_COMMAND,
  COMMAND_PRIORITY_LOW,
  FORMAT_TEXT_COMMAND,
  REDO_COMMAND,
  UNDO_COMMAND,
  type LexicalEditor,
} from 'lexical';
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Code,
  ChevronDown,
  Link2,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  ListChecks,
  Quote,
  Minus,
  ImagePlus,
  Undo2,
  Redo2,
  Type,
  SquareCode,
} from 'lucide-react';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { Button } from '@kit/ui/button';
import { ButtonGroup } from '@kit/ui/button-group';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@kit/ui/dropdown-menu';
import { Kbd } from '@kit/ui/kbd';
import { Separator } from '@kit/ui/separator';
import { Toggle } from '@kit/ui/toggle';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from '@kit/ui/tooltip';

import type { EditorActions, EditorCommand, Translate } from './types';
export { LinkEditor } from './link-editor';

const formats = [
  ['bold', Bold, 'Bold', '⌘ B'],
  ['italic', Italic, 'Italic', '⌘ I'],
  ['underline', Underline, 'Underline', '⌘ U'],
  ['strikethrough', Strikethrough, 'Strikethrough', ''],
  ['code', Code, 'Inline code', ''],
] as const;

type Controls = EditorActions & {
  t: Translate;
  code?: boolean;
  openImage?: () => void;
  compact?: boolean;
  /** Keep the floating toolbar out of the way while a pointer selects. */
  held?: boolean;
  children?: ReactNode;
};

export function blockCommands({ editor, code, openImage, t }: Controls) {
  const commands: Array<EditorCommand> = [];

  function add({
    id,
    label,
    icon,
    perform,
  }: {
    id: string;
    label: string;
    icon: ReactNode;
    perform: () => void;
  }) {
    commands.push({
      id,
      label: t(label),
      icon,
      group: t('Formatting'),
      onSelect: perform,
    });
  }

  function block(
    create: () =>
      | ReturnType<typeof $createParagraphNode>
      | ReturnType<typeof $createHeadingNode>
      | ReturnType<typeof $createQuoteNode>
      | ReturnType<typeof $createCodeNode>,
  ) {
    editor.update(() => {
      let selection = $getSelection() ?? $getRoot().selectEnd();

      if (
        $findMatchingParent(selection.getNodes()[0] ?? $getRoot(), $isListNode)
      ) {
        editor.dispatchCommand(REMOVE_LIST_COMMAND, undefined);
        selection = $getSelection() ?? selection;
      }

      $setBlocksType(selection, create);
    });
  }

  add({
    id: 'paragraph',
    label: 'Text',
    icon: <Type />,
    perform: () => block($createParagraphNode),
  });

  add({
    id: 'h1',
    label: 'Heading',
    icon: <Heading1 />,
    perform: () => block(() => $createHeadingNode('h1')),
  });

  add({
    id: 'h2',
    label: 'Subheading',
    icon: <Heading2 />,
    perform: () => block(() => $createHeadingNode('h2')),
  });

  add({
    id: 'h3',
    label: 'Small heading',
    icon: <Heading3 />,
    perform: () => block(() => $createHeadingNode('h3')),
  });

  add({
    id: 'bullet',
    label: 'Bullet list',
    icon: <List />,
    perform: () =>
      editor.dispatchCommand(INSERT_UNORDERED_LIST_COMMAND, undefined),
  });

  add({
    id: 'number',
    label: 'Numbered list',
    icon: <ListOrdered />,
    perform: () =>
      editor.dispatchCommand(INSERT_ORDERED_LIST_COMMAND, undefined),
  });

  add({
    id: 'check',
    label: 'Task list',
    icon: <ListChecks />,
    perform: () => editor.dispatchCommand(INSERT_CHECK_LIST_COMMAND, undefined),
  });

  add({
    id: 'quote',
    label: 'Quote',
    icon: <Quote />,
    perform: () => block($createQuoteNode),
  });

  add({
    id: 'rule',
    label: 'Divider',
    icon: <Minus />,
    perform: () =>
      editor.dispatchCommand(INSERT_HORIZONTAL_RULE_COMMAND, undefined),
  });

  if (code) {
    add({
      id: 'code',
      label: 'Code block',
      icon: <SquareCode />,
      perform: () => block(() => $createCodeNode()),
    });
  }

  if (openImage) {
    add({
      id: 'image',
      label: 'Image',
      icon: <ImagePlus />,
      perform: openImage,
    });
  }

  return commands;
}

function useFormatting(editor: LexicalEditor) {
  const [undo, setUndo] = useState(false),
    [redo, setRedo] = useState(false);

  const [state, set] = useState({
    active: [] as Array<string>,
    block: 'paragraph',
    link: false,
  });

  useEffect(() => {
    function read() {
      const s = $getSelection();

      if (!$isRangeSelection(s)) {
        return;
      }

      const anchor = s.anchor.getNode();

      const node = $findMatchingParent(
        anchor,
        (n) =>
          $isHeadingNode(n) ||
          $isQuoteNode(n) ||
          $isListNode(n) ||
          $isCodeNode(n),
      );

      let block;

      if ($isHeadingNode(node)) {
        block = node.getTag();
      } else if ($isListNode(node)) {
        block = node.getListType();
      } else {
        block = node?.getType() ?? 'paragraph';
      }

      set({
        block,
        active: formats
          .filter(([name]) => s.hasFormat(name))
          .map(([name]) => name),
        link: !!$findMatchingParent(anchor, $isLinkNode),
      });
    }

    editor.getEditorState().read(read);

    return mergeRegister(
      editor.registerCommand(
        CAN_UNDO_COMMAND,
        (v) => {
          setUndo(v);
          return false;
        },
        COMMAND_PRIORITY_LOW,
      ),
      editor.registerCommand(
        CAN_REDO_COMMAND,
        (v) => {
          setRedo(v);
          return false;
        },
        COMMAND_PRIORITY_LOW,
      ),
      editor.registerUpdateListener(({ editorState }) =>
        editorState.read(read),
      ),
    );
  }, [editor]);

  return { ...state, undo, redo };
}

export function EditorToolbar(props: Controls) {
  const { editor, compact, t } = props;
  const state = useFormatting(editor);
  const items = blockCommands(props);

  return (
    <TooltipProvider delay={400}>
      <div
        role="group"
        aria-label={t('Formatting tools')}
        className="text-muted-foreground flex min-w-0 flex-wrap items-center gap-0.5 p-1"
        onMouseDown={(e) => e.preventDefault()}
      >
        {!compact && (
          <>
            <ButtonGroup>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label={t('Undo')}
                title={t('Undo')}
                disabled={!state.undo}
                onClick={() => editor.dispatchCommand(UNDO_COMMAND, undefined)}
              >
                <Undo2 />
              </Button>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label={t('Redo')}
                title={t('Redo')}
                disabled={!state.redo}
                onClick={() => editor.dispatchCommand(REDO_COMMAND, undefined)}
              >
                <Redo2 />
              </Button>
            </ButtonGroup>
            <Separator orientation="vertical" className="mx-1 h-4!" />
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    aria-label={t('Block type')}
                  />
                }
              >
                {items.find((c) => c.id === state.block)?.label ?? t('Text')}
                <ChevronDown />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" finalFocus={false}>
                {items.map((c) => (
                  <DropdownMenuItem
                    key={c.id}
                    onClick={() => c.onSelect(editor)}
                  >
                    {c.icon}
                    {c.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        )}
        {formats.map(([key, Icon, label, hint]) => (
          <Tooltip key={key}>
            <TooltipTrigger
              render={
                <Toggle
                  type="button"
                  size="sm"
                  className="data-pressed:text-foreground size-8"
                  aria-label={t(label)}
                  pressed={state.active.includes(key)}
                  onPressedChange={() =>
                    editor.dispatchCommand(FORMAT_TEXT_COMMAND, key)
                  }
                />
              }
            >
              <Icon />
            </TooltipTrigger>
            <TooltipContent>
              {t(label)}
              {hint && <Kbd>{hint}</Kbd>}
            </TooltipContent>
          </Tooltip>
        ))}
        <Toggle
          size="sm"
          type="button"
          aria-label={t('Link')}
          title={t('Link') + ' (⌘ K)'}
          pressed={state.link}
          onPressedChange={props.openLink}
        >
          <Link2 />
        </Toggle>
        {!compact &&
          items
            .filter((c) =>
              ['bullet', 'number', 'check', 'quote', 'image'].includes(c.id),
            )
            .map((c) => (
              <Toggle
                key={c.id}
                type="button"
                size="sm"
                title={c.label}
                aria-label={c.label}
                pressed={state.block === c.id}
                onPressedChange={() => c.onSelect(editor)}
              >
                {c.icon}
              </Toggle>
            ))}
        {props.children}
      </div>
    </TooltipProvider>
  );
}

export function FloatingToolbar(props: Controls) {
  const [range, set] = useState<Range>();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function update() {
      const selection = window.getSelection();
      const root = props.editor.getRootElement();

      if (
        selection &&
        !selection.isCollapsed &&
        root?.contains(selection.anchorNode) &&
        root.contains(selection.focusNode)
      ) {
        set(selection.getRangeAt(0).cloneRange());
      } else if (!ref.current?.contains(document.activeElement)) {
        set(undefined);
      }
    }

    document.addEventListener('selectionchange', update);
    return () => document.removeEventListener('selectionchange', update);
  }, [props.editor]);

  useLayoutEffect(() => {
    const el = ref.current,
      root = props.editor.getRootElement();

    if (!el || !range || !root) {
      return;
    }

    const anchor = {
      contextElement: root,
      getBoundingClientRect: () => range.getBoundingClientRect(),
      getClientRects: () => range.getClientRects(),
    };

    return autoUpdate(anchor, el, () => {
      void computePosition(anchor, el, {
        placement: 'top',
        middleware: [inline(), offset(6), flip(), shift({ padding: 6 })],
      }).then(({ x, y }) => {
        const bounds = root.getBoundingClientRect(),
          rect = range.getBoundingClientRect();

        Object.assign(el.style, {
          left: x + 'px',
          top: y + 'px',
          visibility:
            props.held || rect.bottom < bounds.top || rect.top > bounds.bottom
              ? 'hidden'
              : 'visible',
        });
      });
    });
  }, [range, props.editor, props.held]);

  return range ? (
    <div
      ref={ref}
      className="bg-popover text-popover-foreground absolute z-50 max-w-[calc(100vw-1rem)] rounded-lg border shadow-md"
      style={{ visibility: 'hidden' }}
    >
      <EditorToolbar {...props} compact />
    </div>
  ) : null;
}
