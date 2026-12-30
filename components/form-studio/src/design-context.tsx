'use client';
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import type { FormSize } from '@kit/forms/model';

import type { BlockRef } from './contracts';
import type { MediaUpload } from './journey-media';

type Place = 'canvas' | 'outline';
type Menu = { x: number; y: number; ref: BlockRef; at?: Place };

type Design = {
  /** The size being edited. Canvas, inspector and drags all follow it. */
  size: FormSize;
  resize: (size: FormSize) => void;
  isolated: BlockRef | undefined;
  isolate: (ref?: BlockRef) => void;
  /** The block menu and where it was opened. */
  menu: Menu | undefined;
  openMenu: (menu?: Menu) => void;
  /** The block whose name is being typed, and where: only one field may open. */
  renaming: (BlockRef & { at: Place }) | undefined;
  rename: (ref?: BlockRef, at?: Place) => void;
};

const Context = createContext<Design>({
  size: 'desktop',
  resize: () => {},
  isolated: undefined,
  isolate: () => {},
  menu: undefined,
  openMenu: () => {},
  renaming: undefined,
  rename: () => {},
});

/** Which inspector sections are open, by title. */
export const Folds = createContext(new Map<string, boolean>());

/** Sends pictures. It outlives the inspector, so choosing another block does not
 * stop a file on its way. */
export const Uploads = createContext<
  ((ref: BlockRef, size: FormSize) => MediaUpload) | undefined
>(undefined);

export const useDesign = () => useContext(Context);

export function DesignProvider({ children }: { children: ReactNode }) {
  const [size, resize] = useState<FormSize>('desktop');
  const [isolated, isolate] = useState<BlockRef>();
  const [menu, openMenu] = useState<Design['menu']>();

  const [renaming, name] = useState<Design['renaming']>();

  const rename = useCallback<Design['rename']>(
    (ref, at = 'canvas') => name(ref && { ...ref, at }),
    [],
  );

  const value = useMemo(
    () => ({
      size,
      resize,
      isolated,
      isolate,
      menu,
      openMenu,
      renaming,
      rename,
    }),
    [size, isolated, menu, renaming, rename],
  );

  const [folds] = useState(() => new Map<string, boolean>());

  return (
    <Context.Provider value={value}>
      <Folds.Provider value={folds}>{children}</Folds.Provider>
    </Context.Provider>
  );
}
