import {
  ArrowUp,
  ChevronDown,
  Paperclip,
  Boxes,
  Check,
  MoreHorizontal,
  Pencil,
} from "lucide-react";

const rows = [
  ["Fjord Labs", "Active", "$8,400", "bg-indigo-100 text-indigo-700"],
  ["Acme Inc.", "Pending", "$3,200", "bg-amber-100 text-amber-700"],
  ["Orbit", "Active", "$5,900", "bg-emerald-100 text-emerald-700"],
] as const;

function Table() {
  return (
    <div className="w-[83%] overflow-hidden rounded-[2cqw] bg-white shadow-lg shadow-blue-950/10 ring-1 ring-black/5">
      {["Customer", ...rows].map((row, i) => {
        const header = typeof row === "string";
        return (
          <div
            key={i}
            className={
              "grid grid-cols-[8%_40%_26%_20%_6%] items-center border-b border-slate-100 px-[3cqw] last:border-0 " +
              (header ? "h-[8cqw] bg-slate-50 text-slate-500" : "h-[10cqw]")
            }
          >
            <span
              className={
                "grid size-[3cqw] place-items-center rounded-[0.7cqw] border " +
                (i === 1 ? "border-blue-600 bg-blue-600 text-white" : "border-slate-300")
              }
            >
              {i === 1 && <Check className="size-[2.3cqw]" />}
            </span>
            {header ? (
              <>
                <span>Customer</span>
                <span>Status</span>
                <span>Value</span>
              </>
            ) : (
              <>
                <span className="flex items-center gap-[1.5cqw]">
                  <span className={"grid size-[5cqw] place-items-center rounded-full " + row[3]}>
                    {row[0][0]}
                  </span>
                  {row[0]}
                </span>
                <span
                  className={
                    "w-fit rounded-full px-[1.6cqw] py-[0.5cqw] text-[2.1cqw] " +
                    (i === 2 ? rows[1][3] : rows[2][3])
                  }
                >
                  {row[1]}
                </span>
                <span>{row[2]}</span>
                <MoreHorizontal className="size-[3cqw]" />
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Board() {
  return (
    <div className="grid w-[87%] grid-cols-3 gap-[2cqw]">
      {[
        { name: "Backlog", color: "bg-slate-400", tasks: ["Research", "Wireframes"] },
        { name: "In progress", color: "bg-violet-500", tasks: ["Dashboard", "Navigation"] },
        { name: "Done", color: "bg-emerald-500", tasks: ["Brand assets"] },
      ].map(({ name, color, tasks }) => (
        <div key={name} className="space-y-[1.7cqw]">
          <div className="flex items-center gap-[1.2cqw]">
            <span className={"size-[1.7cqw] rounded-full " + color} />
            {name}
          </div>
          {tasks.map((task, i) => (
            <div
              key={task}
              className={
                "rounded-[1.8cqw] bg-white p-[2.2cqw] ring-1 ring-black/5 " +
                (task === "Dashboard"
                  ? "relative z-10 translate-x-[2cqw] rotate-6 shadow-lg"
                  : "shadow-sm")
              }
            >
              {task}
              <div className="mt-[3cqw] flex items-center justify-between">
                <span className={"h-[1.4cqw] w-[8cqw] rounded-full opacity-50 " + color} />
                <span
                  className={
                    "grid size-[4cqw] place-items-center rounded-full text-[1.8cqw] " +
                    (i ? rows[1] : rows[0])[3]
                  }
                >
                  {i ? "JD" : "AK"}
                </span>
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function Properties() {
  return (
    <div className="w-[70%] rounded-[2cqw] bg-white px-[4cqw] py-[3cqw] shadow-lg shadow-blue-950/10 ring-1 ring-black/5">
      <div className="mb-[1.5cqw] text-[3cqw] font-semibold">Fjord Labs</div>
      {[
        ["Stage", "Qualified"],
        ["Amount", "$18,000.00"],
        ["Owner", "Ada Lin"],
      ].map(([label, value]) => (
        <div
          key={label}
          className="grid grid-cols-[35%_1fr_auto] items-center border-t border-slate-100 py-[2cqw]"
        >
          <span className="text-slate-500">{label}</span>
          <span className="flex items-center gap-[1.2cqw]">
            {label === "Stage" && <span className="size-[1.6cqw] rounded-full bg-blue-500" />}
            {value}
          </span>
          <Pencil className="size-[2.5cqw] text-slate-400" />
        </div>
      ))}
    </div>
  );
}

export function Artwork({ id }: { id: string }) {
  return (
    <div aria-hidden className="overflow-hidden [container-type:inline-size]">
      <div
        className={
          "grid aspect-[1.86] place-items-center text-[2.4cqw] font-medium text-slate-800 transition-transform group-hover:scale-[1.025] motion-reduce:transition-none " +
          (id === "kanban"
            ? "bg-gradient-to-br from-violet-50 to-indigo-100"
            : "bg-gradient-to-br from-cyan-50 to-blue-100")
        }
      >
        {id === "kanban" ? (
          <Board />
        ) : id === "data-table" ? (
          <Table />
        ) : id === "timeline" ? (
          <div className="w-[82%] rounded-xl bg-background p-[4cqw] text-foreground shadow-sm">
            <div className="mb-[2cqw] font-semibold">Deal history</div>
            {["Ada approved the proposal", "Mei added a comment", "Stage changed to Review"].map(
              (text, i) => (
                <div
                  key={text}
                  className="relative ms-2 border-s py-[2cqw] ps-[4cqw] text-muted-foreground"
                >
                  <span className="absolute top-1/2 start-0 size-[2cqw] -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground ring-2 ring-background" />
                  {i === 1 ? <strong className="text-foreground">{text}</strong> : text}
                </div>
              ),
            )}
          </div>
        ) : id === "editor" ? (
          <div className="w-[83%] rounded-[2cqw] bg-white p-[3cqw] shadow-lg shadow-blue-950/10 ring-1 ring-black/5">
            <div className="mb-[2cqw] text-[3cqw] font-semibold">Launch notes</div>
            <div>
              Share the proposal with{" "}
              <span className="rounded bg-blue-50 text-blue-700">@Sarah Chen</span>
            </div>
            <div className="mt-[5cqw] flex items-center gap-[3cqw] text-slate-500">
              <b>B</b>
              <i>I</i>
              <Paperclip className="size-[3cqw]" />
              <span className="ms-auto flex items-center gap-1 rounded bg-slate-900 px-[2cqw] py-[1cqw] text-white">
                <ArrowUp className="size-[3cqw]" />
                Comment
              </span>
            </div>
          </div>
        ) : id === "money-input" ? (
          <div className="w-[80%] rounded-[3cqw] bg-white p-[4cqw] shadow-lg shadow-blue-950/10 ring-1 ring-black/5">
            <div className="mb-[2cqw] text-[3cqw] font-semibold">Invoice amount</div>
            <div className="flex items-center justify-between rounded-[2cqw] border border-slate-200 px-[3cqw] py-[2cqw] text-[4cqw] tabular-nums">
              $12,500.00
              <span className="flex items-center gap-[1cqw] text-[3cqw]">
                USD
                <ChevronDown className="size-[3cqw]" />
              </span>
            </div>
          </div>
        ) : id === "properties" ? (
          <Properties />
        ) : (
          <Boxes size={48} />
        )}
      </div>
    </div>
  );
}
