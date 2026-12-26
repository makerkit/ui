import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@kit/ui/select";
import { Dialog, DialogContent, DialogTitle } from "@kit/ui/dialog";
import { useId, useRef, useState } from "react";
import { Button } from "@kit/ui/button";
import { available, type KanbanLabels, type KanbanProps } from "./model";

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
  const source = board.columns.find((column) => column.items.some((item) => getId(item) === id));
  const card = source?.items.find((item) => getId(item) === id);
  const options = board.columns
    .filter(
      (column) =>
        source &&
        card !== undefined &&
        available(column) &&
        board.onMove &&
        board.canMove?.(card, column.id, source.id) !== false,
    )
    .map((column) => {
      const items = column.items.filter((item) => getId(item) !== id);
      const positions = [...items.map(getId), null]
        .map((before, index) => {
          const previous = items[index - 1];
          return {
            before,
            value: JSON.stringify(before),
            label: previous === undefined ? labels.first : labels.after(getLabel(previous)),
          };
        })
        .filter((_, index) => column !== source || column.items[index] !== card);
      return { column, positions };
    })
    .filter((option) => option.positions.length);
  const [to, setTo] = useState(options[0]?.column.id);
  const [anchor, setAnchor] = useState<string | null>();
  const target = options.find((option) => option.column.id === to);
  const choice =
    anchor === undefined
      ? target?.positions[0]
      : target?.positions.find((pos) => pos.before === anchor);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent initialFocus={trigger} finalFocus={false} showCloseButton={false}>
        <form
          className="grid min-w-0 gap-4 text-sm"
          onSubmit={(event) => {
            event.preventDefault();
            if (target && choice) submit(target.column.id, choice.before);
          }}
        >
          <DialogTitle className="wrap-anywhere">{title}</DialogTitle>
          <div className="grid min-w-0 gap-1.5">
            <span id={columnLabel}>{labels.destination}</span>
            <Select
              value={target?.column.id ?? null}
              onValueChange={(value) => {
                if (value === null) return;
                setTo(value);
                setAnchor(undefined);
              }}
            >
              <SelectTrigger ref={trigger} aria-labelledby={columnLabel} className="w-full min-h-9">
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
                const selected = target?.positions.find((position) => position.value === value);
                if (selected) setAnchor(selected.before);
              }}
            >
              <SelectTrigger aria-labelledby={positionLabel} className="w-full min-h-9">
                <SelectValue className="min-w-0">
                  <span className="truncate">{choice?.label}</span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                {target?.positions.map(({ label, value }) => (
                  <SelectItem key={value} value={value}>
                    <span className="whitespace-normal wrap-anywhere">{label}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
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
