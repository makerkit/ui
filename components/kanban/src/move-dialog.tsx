import { useEffect, useRef, useState } from "react";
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
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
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
    <dialog
      ref={ref}
      onCancel={close}
      aria-label={title}
      className="fixed inset-0 m-auto w-88 max-w-[92vw] rounded-xl border bg-popover p-5 text-popover-foreground shadow-xl backdrop:bg-black/35"
    >
      <form
        className="grid gap-4 text-sm"
        onSubmit={(event) => {
          event.preventDefault();
          if (target && choice) submit(target.column.id, choice.before);
        }}
      >
        <h2 className="font-semibold wrap-anywhere">{title}</h2>
        <label className="grid gap-1.5">
          {labels.destination}
          <select
            className="w-full rounded-md border bg-background p-2"
            value={to}
            onChange={(event) => {
              setTo(event.target.value);
              setAnchor(undefined);
            }}
          >
            {options.map(({ column }) => (
              <option key={column.id} value={column.id}>
                {column.title}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5">
          {labels.position}
          <select
            className="w-full rounded-md border bg-background p-2"
            value={choice ? target?.positions.indexOf(choice) : -1}
            onChange={(event) => setAnchor(target?.positions[Number(event.target.value)]?.before)}
          >
            {target?.positions.map(({ label, before }, index) => (
              <option key={JSON.stringify(before)} value={index}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={close}>
            {labels.cancel}
          </Button>
          <Button type="submit" disabled={!choice}>
            {labels.move}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
