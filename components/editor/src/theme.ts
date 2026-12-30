import type { EditorThemeClasses } from 'lexical';

export const editorTheme: EditorThemeClasses = {
  text: {
    bold: 'font-semibold',
    italic: 'italic',
    underline: 'underline',
    strikethrough: 'line-through',
    underlineStrikethrough: 'underline line-through',
    code: 'rounded bg-muted px-1 font-mono text-[0.9em]',
    highlight: 'bg-accent',
  },
  code: 'block whitespace-pre-wrap bg-muted rounded p-3 font-mono',
  list: {
    // It only holds a deeper list, so it has no bullet or box of its own.
    nested: { listitem: 'list-none before:hidden' },
    checklist: 'list-none!',
    listitemChecked:
      "relative line-through text-muted-foreground before:absolute before:-left-5 before:content-['☑']",
    listitemUnchecked:
      "relative before:absolute before:-left-5 before:content-['☐']",
  },
};
