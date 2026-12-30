import { mergeRegister } from '@lexical/utils';
import {
  $getSelection,
  $isRangeSelection,
  type LexicalEditor,
  PASTE_COMMAND,
  DROP_COMMAND,
  COMMAND_PRIORITY_CRITICAL,
} from 'lexical';

import { validMention, MAX_JSON, MAX_SOURCE } from './model';
import { $createMention } from './nodes';
import type { SurfaceProps } from './types';
// Never hand arbitrary clipboard nodes or HTML to the editor. Cross-app paste
// is plain text. Only an explicit resolver can restore structured identity.
export function registerClipboard(
  editor: LexicalEditor,
  p: SurfaceProps,
  add: (files: Array<File>) => void,
) {
  function paste(event: Event, data: DataTransfer | null) {
    if (!data || !editor.isEditable()) {
      return false;
    }

    event.preventDefault();

    if (data.files.length) {
      add(Array.from(data.files));
      return true;
    }

    const selection = $getSelection();

    if (!$isRangeSelection(selection)) {
      return true;
    }

    const raw = data.getData('application/x-lexical-editor');

    if (raw && raw.length <= MAX_JSON) {
      try {
        const parsed = JSON.parse(raw) as {
          namespace: string;
          nodes: Array<unknown>;
        };

        if (
          parsed.namespace === 'makerkit-editor-v1' &&
          Array.isArray(parsed.nodes)
        ) {
          const items = parsed.nodes.flatMap(function read(
            node: unknown,
          ): Array<string | ReturnType<typeof $createMention>> {
            if (!node || typeof node !== 'object') {
              return [];
            }

            if ('type' in node && node.type === 'mention') {
              const ref = validMention(node) ? p.pasteMention?.(node) : null;
              return ref ? [$createMention(ref)] : ['@…'];
            }

            if ('children' in node && Array.isArray(node.children)) {
              return [...node.children.flatMap(read), '\n'];
            }

            if ('text' in node && typeof node.text === 'string') {
              return [node.text];
            }

            return ['\n'];
          });

          if (raw.includes('"mention"')) {
            for (const item of items) {
              if (typeof item === 'string') {
                selection.insertRawText(item);
              } else {
                selection.insertNodes([item]);
              }
            }

            return true;
          }
        }
      } catch {
        return true;
      }
    }

    const text = data.getData('text/plain');

    if (text.length <= MAX_SOURCE) {
      selection.insertRawText(text);
    }

    return true;
  }

  return mergeRegister(
    editor.registerCommand(
      PASTE_COMMAND,
      (e) => {
        const clipboardContent = () => {
          if ('clipboardData' in e) {
            return e.clipboardData;
          }

          if ('dataTransfer' in e) {
            return e.dataTransfer;
          }

          return null;
        };

        return paste(e, clipboardContent());
      },
      COMMAND_PRIORITY_CRITICAL,
    ),
    editor.registerCommand(
      DROP_COMMAND,
      (e) => paste(e, e.dataTransfer),
      COMMAND_PRIORITY_CRITICAL,
    ),
  );
}
