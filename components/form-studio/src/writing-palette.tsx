'use client';
import {
  Columns2,
  Eye,
  FileText,
  GitBranch,
  LayoutTemplate,
  List,
  Route,
  type LucideIcon,
} from 'lucide-react';
import { useRef, useState } from 'react';

import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@kit/ui/command';

import {
  caret,
  type BlockRef,
  type DocumentSelection,
  type StudioView,
} from './contracts';
import { title } from './model';
import { nameOf } from './names';
import { documentPage } from './studio-document';
import { icon } from './tools';
import { useWriting } from './writing-context';
import { insertCommands } from './writing-menu';

const views: ReadonlyArray<readonly [StudioView, string, LucideIcon]> = [
  ['design', 'Open Design', LayoutTemplate],
  ['journey', 'Open Journey', Route],
  ['logic', 'Open Logic', GitBranch],
  ['preview', 'Open Preview', Eye],
];

type Props = {
  open: boolean;
  toggle: (open: boolean) => void;
  arranged: boolean;
  arrange: (value: boolean) => void;
};

/** Search the form, jump to a question or page, or add at the caret. */
export function WritingPalette(p: Props) {
  const session = useWriting();
  const [selection, keep] = useState<DocumentSelection>();
  const next = useRef<() => void>(undefined);

  // The dialog takes focus, so remember where the caret was before it opens.
  if (p.open && !selection) {
    keep(session.store.get().selection);
  }

  function back() {
    if (selection?.type === 'page') {
      session.placeAtEnd(selection.page);
    } else if (selection) {
      session.store.select(selection, true);
    }
  }

  return (
    <CommandDialog
      title="Search this form"
      description="Find a question, a page or a block to add"
      open={p.open}
      onOpenChange={p.toggle}
      onOpenChangeComplete={(shown) => {
        if (shown) {
          return;
        }

        const run = next.current;
        next.current = undefined;
        keep(undefined);
        back();
        run?.();
      }}
    >
      <Entries
        {...p}
        choose={(run) => {
          next.current = run;
          p.toggle(false);
        }}
      />
    </CommandDialog>
  );
}

function Entries({
  arranged,
  arrange,
  choose,
}: Props & { choose: (run: () => void) => void }) {
  const session = useWriting();
  const doc = session.store.get();
  const { definition, presentation } = doc;

  const row = (
    key: string,
    name: string,
    {
      detail,
      Icon,
      run,
    }: { detail: string; Icon: LucideIcon; run: () => void },
  ) => (
    <CommandItem
      key={key}
      value={name + ' ' + detail + ' ' + key}
      onSelect={() => choose(run)}
    >
      <Icon className="text-muted-foreground" />
      <span className="truncate">{name}</span>
      {detail && (
        <span className="text-muted-foreground ms-auto shrink-0 text-xs">
          {detail}
        </span>
      )}
    </CommandItem>
  );

  function jump(ref: BlockRef) {
    const offset = nameOf(session.store.get(), ref.page, ref.id).length;
    session.store.select(caret({ ...ref, part: 'label', offset }), true);
  }

  return (
    <Command>
      <CommandInput placeholder="Search questions, pages and blocks" />
      <CommandList>
        <CommandEmpty>No matches</CommandEmpty>
        <CommandGroup heading="Questions">
          {definition.steps.flatMap((step, i) =>
            documentPage(step, presentation)
              .all.filter((block) => block.field)
              .map((block) =>
                row(step.id + ':' + block.id, nameOf(doc, step.id, block.id), {
                  detail: definition.steps.length > 1 ? 'Page ' + (i + 1) : '',
                  Icon: icon(
                    step.fields.find((f) => f.id === block.field)?.type ?? '',
                  ),
                  run: () => jump({ page: step.id, id: block.id }),
                }),
              ),
          )}
        </CommandGroup>
        <CommandGroup heading="Pages">
          {definition.steps.map((step, i) =>
            row(step.id, title(step, definition), {
              detail: 'Page ' + (i + 1),
              Icon: FileText,
              run: () => {
                const [first] = documentPage(step, presentation).roots;

                if (first) {
                  session.selectBlocks(step.id, [first.id]);
                } else {
                  session.placeAtEnd(step.id);
                }
              },
            }),
          )}
        </CommandGroup>
        <CommandGroup heading="Add at the caret">
          {insertCommands(session).map((c) =>
            row(c.id, c.name, { detail: '', Icon: c.Icon, run: c.run }),
          )}
        </CommandGroup>
        <CommandGroup heading="View">
          {row('reading', arranged ? 'Show as one column' : 'Show columns', {
            detail: '',
            Icon: arranged ? List : Columns2,
            run: () => arrange(!arranged),
          })}
          {session.studio().go &&
            views.map(([view, name, Icon]) =>
              row(view, name, {
                detail: '',
                Icon,
                run: () => session.studio().go?.(view),
              }),
            )}
        </CommandGroup>
      </CommandList>
    </Command>
  );
}
