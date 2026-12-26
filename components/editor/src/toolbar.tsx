"use client";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { autoUpdate, computePosition, flip, shift, offset, inline } from "@floating-ui/dom";
import {
  $createHeadingNode,
  $createQuoteNode,
  $isHeadingNode,
  $isQuoteNode,
} from "@lexical/rich-text";
import { $createCodeNode, $isCodeNode } from "@lexical/code-core";
import {
  $isListNode,
  INSERT_CHECK_LIST_COMMAND,
  INSERT_ORDERED_LIST_COMMAND,
  INSERT_UNORDERED_LIST_COMMAND,
  REMOVE_LIST_COMMAND,
} from "@lexical/list";
import { INSERT_HORIZONTAL_RULE_COMMAND } from "@lexical/extension";
import { $isLinkNode, $createLinkNode, TOGGLE_LINK_COMMAND } from "@lexical/link";
import { $setBlocksType } from "@lexical/selection";
import { $findMatchingParent, mergeRegister } from "@lexical/utils";
import {
  $createParagraphNode,
  $getRoot,
  $getSelection,
  $isRangeSelection,
  $setSelection,
  $createTextNode,
  CAN_REDO_COMMAND,
  CAN_UNDO_COMMAND,
  COMMAND_PRIORITY_LOW,
  FORMAT_TEXT_COMMAND,
  REDO_COMMAND,
  UNDO_COMMAND,
  type LexicalEditor,
  type RangeSelection,
} from "lexical";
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
} from "lucide-react";
import { Button } from "@kit/ui/button";
import { Input } from "@kit/ui/input";
import { ButtonGroup } from "@kit/ui/button-group";
import { Toggle } from "@kit/ui/toggle";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@kit/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@kit/ui/dropdown-menu";
import { Separator } from "@kit/ui/separator";
import { Popover, PopoverContent, PopoverTrigger } from "@kit/ui/popover";
import { Kbd } from "@kit/ui/kbd";
import { safeHref, type LinkPolicy } from "./model";
import type { EditorActions, EditorCommand, Translate } from "./types";

const formats = [
  ["bold", Bold, "Bold", "⌘ B"],
  ["italic", Italic, "Italic", "⌘ I"],
  ["underline", Underline, "Underline", "⌘ U"],
  ["strikethrough", Strikethrough, "Strikethrough", ""],
  ["code", Code, "Inline code", ""],
] as const;
type Controls = EditorActions & {
  t: Translate;
  code?: boolean;
  openImage?: () => void;
  compact?: boolean;
  children?: ReactNode;
};
export function blockCommands({ editor, code, openImage, t }: Controls) {
  const commands: EditorCommand[] = [];
  function add(id: string, label: string, icon: ReactNode, perform: () => void) {
    commands.push({ id, label: t(label), icon, group: t("Formatting"), onSelect: perform });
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
      if ($findMatchingParent(selection.getNodes()[0] ?? $getRoot(), $isListNode)) {
        editor.dispatchCommand(REMOVE_LIST_COMMAND, undefined);
        selection = $getSelection() ?? selection;
      }
      $setBlocksType(selection, create);
    });
  }
  add("paragraph", "Text", <Type />, () => block($createParagraphNode));
  add("h1", "Heading", <Heading1 />, () => block(() => $createHeadingNode("h1")));
  add("h2", "Subheading", <Heading2 />, () => block(() => $createHeadingNode("h2")));
  add("h3", "Small heading", <Heading3 />, () => block(() => $createHeadingNode("h3")));
  add("bullet", "Bullet list", <List />, () =>
    editor.dispatchCommand(INSERT_UNORDERED_LIST_COMMAND, undefined),
  );
  add("number", "Numbered list", <ListOrdered />, () =>
    editor.dispatchCommand(INSERT_ORDERED_LIST_COMMAND, undefined),
  );
  add("check", "Task list", <ListChecks />, () =>
    editor.dispatchCommand(INSERT_CHECK_LIST_COMMAND, undefined),
  );
  add("quote", "Quote", <Quote />, () => block($createQuoteNode));
  add("rule", "Divider", <Minus />, () =>
    editor.dispatchCommand(INSERT_HORIZONTAL_RULE_COMMAND, undefined),
  );
  if (code) add("code", "Code block", <SquareCode />, () => block(() => $createCodeNode()));
  if (openImage) add("image", "Image", <ImagePlus />, openImage);
  return commands;
}
function useFormatting(editor: LexicalEditor) {
  const [undo, setUndo] = useState(false),
    [redo, setRedo] = useState(false);
  const [state, set] = useState({ active: [] as string[], block: "paragraph", link: false });
  useEffect(() => {
    function read() {
      const s = $getSelection();
      if (!$isRangeSelection(s)) return;
      const anchor = s.anchor.getNode();
      const node = $findMatchingParent(
        anchor,
        (n) => $isHeadingNode(n) || $isQuoteNode(n) || $isListNode(n) || $isCodeNode(n),
      );
      const block = $isHeadingNode(node)
        ? node.getTag()
        : $isListNode(node)
          ? node.getListType()
          : (node?.getType() ?? "paragraph");
      set({
        block,
        active: formats.filter(([name]) => s.hasFormat(name)).map(([name]) => name),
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
      editor.registerUpdateListener(({ editorState }) => editorState.read(read)),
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
        aria-label={t("Formatting tools")}
        className="flex min-w-0 flex-wrap items-center gap-0.5 p-1 text-muted-foreground"
        onMouseDown={(e) => e.preventDefault()}
      >
        {!compact && (
          <>
            <ButtonGroup>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label={t("Undo")}
                title={t("Undo")}
                disabled={!state.undo}
                onClick={() => editor.dispatchCommand(UNDO_COMMAND, undefined)}
              >
                <Undo2 />
              </Button>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label={t("Redo")}
                title={t("Redo")}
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
                  <Button type="button" size="sm" variant="ghost" aria-label={t("Block type")} />
                }
              >
                {items.find((c) => c.id === state.block)?.label ?? t("Text")}
                <ChevronDown />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" finalFocus={false}>
                {items.map((c) => (
                  <DropdownMenuItem key={c.id} onClick={() => c.onSelect(editor)}>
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
                  className="size-8 data-pressed:text-foreground"
                  aria-label={t(label)}
                  pressed={state.active.includes(key)}
                  onPressedChange={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, key)}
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
          aria-label={t("Link")}
          title={t("Link") + " (⌘ K)"}
          pressed={state.link}
          onPressedChange={props.openLink}
        >
          <Link2 />
        </Toggle>
        {!compact &&
          items
            .filter((c) => ["bullet", "number", "check", "quote", "image"].includes(c.id))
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
      )
        set(selection.getRangeAt(0).cloneRange());
      else if (!ref.current?.contains(document.activeElement)) set(undefined);
    }
    document.addEventListener("selectionchange", update);
    return () => document.removeEventListener("selectionchange", update);
  }, [props.editor]);
  useLayoutEffect(() => {
    const el = ref.current,
      root = props.editor.getRootElement();
    if (!el || !range || !root) return;
    const anchor = {
      contextElement: root,
      getBoundingClientRect: () => range.getBoundingClientRect(),
      getClientRects: () => range.getClientRects(),
    };
    return autoUpdate(anchor, el, () => {
      void computePosition(anchor, el, {
        placement: "top",
        middleware: [inline(), offset(6), flip(), shift({ padding: 6 })],
      }).then(({ x, y }) => {
        const bounds = root.getBoundingClientRect(),
          rect = range.getBoundingClientRect();
        Object.assign(el.style, {
          left: x + "px",
          top: y + "px",
          visibility: rect.bottom < bounds.top || rect.top > bounds.bottom ? "hidden" : "visible",
        });
      });
    });
  }, [range, props.editor]);
  return range ? (
    <div
      ref={ref}
      className="absolute z-50 max-w-[calc(100vw-1rem)] rounded-lg border bg-popover text-popover-foreground shadow-md"
      style={{ visibility: "hidden" }}
    >
      <EditorToolbar {...props} compact />
    </div>
  ) : null;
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
  const [url, change] = useState(""),
    [text, label] = useState(""),
    [invalid, fail] = useState(false),
    [active, linked] = useState(false);
  useLayoutEffect(() => {
    if (!open) return;
    editor.getEditorState().read(() => {
      const s = $getSelection();
      saved.current = $isRangeSelection(s) ? s.clone() : null;
      const link = $isRangeSelection(s)
        ? $findMatchingParent(s.anchor.getNode(), $isLinkNode)
        : null;
      linked(!!link);
      change(link?.getURL() ?? "");
      label(link?.getTextContent() ?? s?.getTextContent() ?? "");
      fail(false);
    });
  }, [editor, open]);
  function finish(mode: "apply" | "remove" | "cancel") {
    const href = safeHref(url, policy);
    if (mode === "apply" && !href) {
      fail(true);
      return;
    }
    editor.update(() => {
      const s = saved.current;
      if (s) $setSelection(s.clone());
      if (mode === "cancel") return;
      const selection = $getSelection() ?? $getRoot().selectEnd();
      if (!$isRangeSelection(selection)) return;
      const link = $findMatchingParent(selection.anchor.getNode(), $isLinkNode);
      if (mode === "remove") {
        editor.dispatchCommand(TOGGLE_LINK_COMMAND, null);
        return;
      }
      if (link) {
        link.setURL(href!);
        if (text && text !== link.getTextContent()) link.clear().append($createTextNode(text));
      } else if (selection.isCollapsed() || text !== selection.getTextContent()) {
        selection.insertNodes([$createLinkNode(href!).append($createTextNode(text || href!))]);
      } else editor.dispatchCommand(TOGGLE_LINK_COMMAND, href!);
    });
    setOpen(false);
    editor.focus();
  }
  return (
    <Popover
      open={open}
      onOpenChange={(v) => {
        if (!v) finish("cancel");
      }}
    >
      <PopoverTrigger
        tabIndex={-1}
        aria-hidden
        className="pointer-events-none absolute bottom-1 left-4 size-px opacity-0"
        type="button"
      />
      <PopoverContent
        align="start"
        finalFocus={false}
        aria-label={t("Edit link")}
        className="max-w-[calc(100vw-1rem)]"
        onKeyDown={(e) => {
          if (
            e.key === "Enter" &&
            !e.nativeEvent.isComposing &&
            e.target instanceof HTMLInputElement
          ) {
            e.preventDefault();
            finish("apply");
          }
        }}
      >
        <Input
          aria-label={t("Link URL")}
          placeholder="https://"
          value={url}
          onChange={(e) => change(e.target.value)}
          aria-invalid={invalid}
        />
        <Input
          aria-label={t("Display text")}
          placeholder={t("Display text")}
          value={text}
          onChange={(e) => label(e.target.value)}
        />
        {invalid && <span role="alert">{t("Invalid link")}</span>}
        <div className="flex flex-wrap items-center gap-1">
          {safeHref(url, policy) && (
            <a
              className="px-1 underline"
              href={safeHref(url, policy)!}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("Open")}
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
              {t("Browse")}
            </Button>
          )}
          {active && (
            <Button type="button" size="sm" variant="ghost" onClick={() => finish("remove")}>
              {t("Remove")}
            </Button>
          )}
          <Button type="button" size="sm" className="ms-auto" onClick={() => finish("apply")}>
            {t("Apply")}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
