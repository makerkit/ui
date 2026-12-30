'use client';
import type { ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@kit/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@kit/ui/popover';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@kit/ui/sheet';
export function FormEmbed({
  mode = 'inline',
  title,
  children,
}: {
  title: string;
  mode?: 'inline' | 'page' | 'sheet' | 'dialog' | 'popover';
  children: ReactNode;
}) {
  const trigger = <Button type="button">{title}</Button>;
  const scroll = 'max-h-[85dvh] overflow-y-auto p-4';

  if (mode === 'dialog') {
    return (
      <Dialog>
        <DialogTrigger render={trigger} />
        <DialogContent className={scroll}>
          <DialogTitle>{title}</DialogTitle>
          {children}
        </DialogContent>
      </Dialog>
    );
  }

  if (mode === 'sheet') {
    return (
      <Sheet>
        <SheetTrigger render={trigger} />
        <SheetContent className="overflow-y-auto p-4">
          <SheetTitle>{title}</SheetTitle>
          {children}
        </SheetContent>
      </Sheet>
    );
  }

  if (mode === 'popover') {
    return (
      <Popover>
        <PopoverTrigger render={trigger} />
        <PopoverContent
          aria-label={title}
          className={scroll + ' w-[min(26rem,94vw)]'}
        >
          {children}
        </PopoverContent>
      </Popover>
    );
  }

  return (
    <section
      aria-label={title}
      className={mode === 'page' ? 'grid min-h-dvh items-center' : ''}
    >
      {children}
    </section>
  );
}
