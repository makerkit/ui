import { useId, useRef, useState } from 'react';

import { Button } from '@kit/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@kit/ui/dialog';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@kit/ui/select';

import { positions, type KanbanLabels, type KanbanProps } from './model';

export function MoveDialog<T>({
  board,
  id,
  title,
  labels,
  close,
  submit,
}: {
  board: KanbanProps<T>;
  id: string;
  title: string;
  labels: KanbanLabels;
  close: () => void;
  submit: (to: string, before: string | null) => void;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const columnLabel = useId();
  const positionLabel = useId();
  const { getId, getLabel } = board;

  const source = board.columns.find((column) =>
    column.items.some((item) => getId(item) === id),
  );

  const card = source?.items.find((item) => getId(item) === id);

  const options = board.columns
    .map((column) => {
      const choices =
        source && card !== undefined
          ? Array.from(
              positions(board, card, { from: source.id, target: column }),
              ({ placement, previous }) => ({
                before: placement.beforeId,
                value: JSON.stringify([placement.beforeId, placement.afterId]),
                label:
                  previous === undefined
                    ? labels.first
                    : labels.after(getLabel(previous)),
              }),
            )
          : [];

      return { column, positions: choices };
    })
    .filter((option) => option.positions.length);

  const [to, setTo] = useState(options[0]?.column.id);

  const [anchor, setAnchor] = useState<string | undefined>(
    options[0]?.positions[0]?.value,
  );

  const target = options.find((option) => option.column.id === to);

  const choice = target?.positions.find((pos) => pos.value === anchor);

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          close();
        }
      }}
    >
      <DialogContent
        initialFocus={trigger}
        finalFocus={false}
        showCloseButton={false}
      >
        <form
          className="grid min-w-0 gap-4 text-sm"
          onSubmit={(event) => {
            event.preventDefault();

            if (target && choice) {
              submit(target.column.id, choice.before);
            }
          }}
        >
          <DialogTitle className="wrap-anywhere">{title}</DialogTitle>
          <div className="grid min-w-0 gap-1.5">
            <span id={columnLabel}>{labels.destination}</span>
            <Select
              value={target?.column.id ?? null}
              onValueChange={(value) => {
                if (value === null) {
                  return;
                }

                setTo(value);

                setAnchor(
                  options.find((entry) => entry.column.id === value)
                    ?.positions[0]?.value,
                );
              }}
            >
              <SelectTrigger
                ref={trigger}
                aria-labelledby={columnLabel}
                className="min-h-9 w-full"
              >
                <SelectValue>{target?.column.title}</SelectValue>
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                {options.map(({ column }) => (
                  <SelectItem key={column.id} value={column.id}>
                    {column.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid min-w-0 gap-1.5">
            <span id={positionLabel}>{labels.position}</span>
            <Select
              value={choice?.value ?? null}
              disabled={!target}
              onValueChange={(value) => {
                const selected = target?.positions.find(
                  (position) => position.value === value,
                );

                if (selected) {
                  setAnchor(selected.value);
                }
              }}
            >
              <SelectTrigger
                aria-labelledby={positionLabel}
                className="min-h-9 w-full"
              >
                <SelectValue className="min-w-0">
                  <span className="truncate">{choice?.label}</span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                {target?.positions.map(({ label, value }) => (
                  <SelectItem key={value} value={value}>
                    <span className="wrap-anywhere whitespace-normal">
                      {label}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {!choice && (
            <p role="alert">
              {board.translate?.('Position changed. Choose again.') ??
                'Position changed. Choose again.'}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={close}>
              {labels.cancel}
            </Button>
            <Button type="submit" disabled={!choice}>
              {labels.move}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
