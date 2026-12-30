'use client';
import { useRef, useState } from 'react';

import type { ControlSkin, FormSize } from '@kit/forms/model';

import { findBlock } from './block-actions';
import type { BlockRef } from './contracts';
import { PreviewState } from './design';
import { DesignProvider, Uploads } from './design-context';
import { DesignEditor } from './design-editor';
import { DragProvider } from './drag-provider';
import { Editing, SelectionBar, useEditing } from './editing';
import { useMediaUpload } from './journey-media';
import type { DesignLayout, Studio } from './model';
import { editBlocks, editStyle } from './responsive';
import { WritingView } from './writing-view';

export function DocumentEditor({
  writing = false,
  ...props
}: {
  studio: Studio;
  renderDesign?: DesignLayout | undefined;
  manage?: () => void;
  writing?: boolean;
}) {
  return writing ? (
    <WritingView studio={props.studio} />
  ) : (
    <Design {...props} />
  );
}

function Design({
  studio: s,
  renderDesign,
  manage,
}: {
  studio: Studio;
  renderDesign?: DesignLayout | undefined;
  manage?: () => void;
}) {
  const surface = useRef<HTMLElement>(null);
  const edits = useEditing(s);

  // The control state on show (hover, error…) belongs to the inspected part.
  const [preview, set] = useState<{ of: string; state: keyof ControlSkin }>();
  const part = JSON.stringify([s.selection, s.layer]);
  const state = preview?.of === part ? preview.state : 'base';

  const send = useMediaUpload(s.media, (target, { source }) => {
    const [ref, size] = JSON.parse(target) as [BlockRef, FormSize];

    if (!source || !findBlock(s, ref)) {
      return;
    }

    const now = s.store.get();

    s.commit(
      size === 'desktop'
        ? editBlocks(now, [ref], (b) => ({ ...b, src: source }))
        : editStyle(now, [ref], { size, delta: { source } }),
    );
  });

  return (
    <PreviewState.Provider
      value={{ state, set: (next) => set({ of: part, state: next }) }}
    >
      <Editing.Provider value={edits}>
        <DesignProvider>
          <Uploads.Provider
            value={send && ((ref, size) => send(JSON.stringify([ref, size])))}
          >
            <DragProvider studio={s}>
              <div
                className="relative min-w-0"
                onKeyDown={edits.keys}
                onPaste={edits.clipboard}
                onCopy={edits.clipboard}
                onCut={edits.clipboard}
              >
                <DesignEditor
                  renderDesign={renderDesign}
                  studio={s}
                  surface={surface}
                  manage={manage}
                />
                <SelectionBar />
              </div>
            </DragProvider>
          </Uploads.Provider>
        </DesignProvider>
      </Editing.Provider>
    </PreviewState.Provider>
  );
}
