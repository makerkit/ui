"use client";
import { useEffect, useRef, useState } from "react";
import { Columns3, Layers, Moon, RotateCcw, Search, Sun, Users } from "lucide-react";
import { KanbanBoard, type KanbanMove, type KanbanColumn, type MoveResult } from "@kit/kanban";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@kit/ui/select";
import { Button } from "@kit/ui/button";
import { Candidate, Deal, Issue } from "./cards";
import {
  fixtures,
  owners,
  persist,
  pick,
  scenarios,
  titles,
  type RecordItem,
  type View,
} from "./fixtures";

export const views: View[] = ["Pipeline", "Delivery", "Recruiting"];
const dots = [
  "bg-slate-400",
  "bg-sky-500",
  "bg-violet-500",
  "bg-amber-500",
  "bg-emerald-500",
  "bg-rose-500",
];
const input = "h-9 rounded-md border bg-background px-2.5 text-sm";
const boards = {
  Pipeline: "Sales pipeline",
  Delivery: "Product delivery",
  Recruiting: "Candidate pipeline",
};
const money = (value: number) => "$" + value.toLocaleString("en-US");

export default function Playground() {
  return <BoardPreview />;
}

export function BoardPreview({ story }: { story?: View }) {
  const [view, setView] = useState<View>(story ?? "Pipeline");
  const [scenario, setScenario] = useState("Default");
  const [dark, setDark] = useState(false);
  const [reset, setReset] = useState(0);
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_MAKERKIT_UI_SITE === "true") return;
    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.classList.toggle("light", !dark);
  }, [dark]);
  return (
    <main
      className={
        "flex flex-col gap-5 bg-background text-foreground " +
        (story ? "h-full " : "h-dvh ") +
        (scenario === "Mobile" ? "mx-auto max-w-[390px]" : "")
      }
      style={
        scenario === "Midnight"
          ? { backgroundColor: "var(--muted)", fontFamily: "Georgia, serif" }
          : undefined
      }
    >
      <nav
        className="flex flex-wrap items-center gap-2 border-b px-4 py-3 md:px-7"
        aria-label="Examples"
      >
        {!story && (
          <>
            {" "}
            <div className="me-4 hidden items-center gap-2 text-sm font-semibold tracking-tight md:flex">
              <span className="grid size-7 place-items-center rounded-md bg-primary text-primary-foreground">
                <Columns3 size={17} />
              </span>
              MakerKit <span className="font-normal text-muted-foreground">/ Kanban</span>
            </div>
            <div className="flex gap-1 rounded-lg bg-muted p-1">
              {views.map((name, i) => {
                const Icon = pick([Layers, Columns3, Users], i);
                return (
                  <button
                    key={name}
                    aria-pressed={view === name}
                    onClick={() => setView(name)}
                    className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-foreground/80 hover:text-foreground aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-xs sm:px-3"
                  >
                    <Icon size={14} />
                    {name}
                  </button>
                );
              })}
            </div>
          </>
        )}
        <Select
          value={scenario}
          onValueChange={(value) => {
            if (value === null) return;
            setScenario(value);
            if (value === "Midnight") setDark(true);
          }}
        >
          <SelectTrigger aria-label="Scenario" className="ms-auto w-48 min-h-9">
            <SelectValue />
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false}>
            {scenarios.map((name) => (
              <SelectItem key={name} value={name}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          aria-label="Reset example"
          variant="ghost"
          size="icon"
          onClick={() => {
            localStorage.removeItem(view + scenario);
            setReset(reset + 1);
          }}
        >
          <RotateCcw />
        </Button>
        {process.env.NEXT_PUBLIC_MAKERKIT_UI_SITE !== "true" && (
          <Button
            aria-label="Toggle dark mode"
            variant="outline"
            size="icon"
            onClick={() => setDark(!dark)}
          >
            {dark ? <Sun /> : <Moon />}
          </Button>
        )}
      </nav>
      <Example key={view + scenario + reset} view={view} scenario={scenario} />
    </main>
  );
}

export function EmbeddedBoard({ view }: { view: View }) {
  return (
    <main className="flex h-dvh flex-col bg-background py-5 text-foreground">
      <Example view={view} scenario="Default" embedded />
    </main>
  );
}

function Example({ view, scenario, embedded = false }: { view: View; scenario: string; embedded?: boolean }) {
  const stages =
    scenario === "Many columns"
      ? Array.from({ length: 18 }, (_, i) => "Stage " + (i + 1))
      : titles[view];
  const [rows, setRows] = useState(() =>
    fixtures(view, scenario, stages).filter(
      (row) => scenario !== "Empty column" || row.stage !== stages[1],
    ),
  );
  const allOwners = view === "Recruiting" ? "All recruiters" : "All owners";
  const [owner, setOwner] = useState("");
  const [query, setQuery] = useState("");
  const [limits, setLimits] = useState<Record<string, number>>({});
  const [detail, setDetail] = useState<RecordItem | null>(null);
  const [retry, setRetry] = useState(false);
  const [ready, setReady] = useState(embedded);
  const modal = useRef<HTMLDialogElement>(null);
  const key = view + scenario;
  useEffect(() => {
    if (embedded) return;
    const saved = localStorage.getItem(key);
    if (saved) setRows(JSON.parse(saved));
    setReady(true);
  }, [key, embedded]);
  useEffect(() => {
    if (ready && !embedded) localStorage.setItem(key, JSON.stringify(rows));
  }, [rows, key, ready, embedded]);
  function open(item: RecordItem) {
    setDetail(item);
    modal.current?.showModal();
  }
  const visible = rows.filter(
    (row) =>
      (!owner || owner === row.owner) && row.title.toLowerCase().includes(query.toLowerCase()),
  );
  // Keep the unloaded part of each stage in its total during live reordering.
  const unloaded = new Map<string, number>();
  const columns: KanbanColumn<RecordItem>[] = stages.map((id, i) => {
    const all = visible.filter((row) => row.stage === id);
    const count = limits[id] ?? (scenario === "1,000 records" ? 20 : i === 0 ? 3 : 5);
    const loading = i === 1 && scenario === "Loading";
    const failed = i === 1 && scenario === "Failed loading" && !retry;
    const items = loading || failed ? [] : all.slice(0, count);
    unloaded.set(
      id,
      all.slice(items.length).reduce((sum, row) => sum + row.amount, 0),
    );
    return {
      id,
      title: id,
      total: all.length,
      items,
      loading,
      ...(failed
        ? { error: "Could not load records.", loadMore: () => setRetry(true) }
        : count < all.length
          ? { loadMore: () => setLimits({ ...limits, [id]: count + 20 }) }
          : {}),
    };
  });
  async function save(move: KanbanMove): Promise<MoveResult> {
    if (scenario === "Concurrent changes")
      setRows((current) =>
        current.map((row) => (row.id === "1" ? { ...row, title: "Updated by Ada" } : row)),
      );
    await new Promise((resolve) => setTimeout(resolve, scenario === "Slow network" ? 2500 : 400));
    if (scenario === "Server rejection" || scenario === "Concurrent changes") return "rejected";
    if (scenario === "Failed move") throw Error("Response lost");
    if (move.from !== move.to) {
      const loaded = columns.find((column) => column.id === move.to)?.items.length ?? 0;
      setLimits((current) => ({
        ...current,
        [move.to]: Math.max(current[move.to] ?? 0, loaded + 1),
      }));
    }
    setRows((current) => persist(current, move));
    return "accepted";
  }
  const Card = view === "Pipeline" ? Deal : view === "Delivery" ? Issue : Candidate;
  return (
    <section data-ready={ready} className="flex min-h-0 flex-1 flex-col gap-4 px-4 md:px-7">
      <div className="flex flex-wrap items-center gap-3">
        <div className="me-auto">
          <h1 className="text-xl font-semibold tracking-tight md:text-2xl">{boards[view]}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {visible.length}{" "}
            {view === "Pipeline"
              ? "deals · " +
                money(visible.reduce((sum, row) => sum + row.amount, 0)) +
                " total value"
              : view === "Delivery"
                ? "issues · Release 2.4"
                : "candidates · 4 openings"}
          </p>
        </div>
        <label className="relative min-w-0">
          <Search size={15} className="absolute start-3 top-3 text-muted-foreground" />
          <input
            aria-label="Search records"
            className={input + " w-40 ps-9 sm:w-52"}
            placeholder={
              "Search " +
              (view === "Pipeline" ? "deals" : view === "Delivery" ? "issues" : "people")
            }
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <Select
          value={owner || allOwners}
          onValueChange={(value) => setOwner(value === allOwners ? "" : (value ?? ""))}
        >
          <SelectTrigger
            aria-label={view === "Recruiting" ? "Recruiter" : "Owner"}
            className="min-h-9 w-36"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false} align="end">
            <SelectItem value={allOwners}>{allOwners}</SelectItem>
            {owners.map((name) => (
              <SelectItem key={name} value={name}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {scenario === "Keyboard" && (
        <p>Tab to a move handle. Press Enter to choose a stage and position.</p>
      )}
      <KanbanBoard
        className="min-h-0 flex-1"
        columns={columns}
        getId={(row) => row.id}
        getLabel={(row) => row.title}
        renderCard={(row) => <Card row={row} open={() => open(row)} />}
        renderColumnHeader={(column) => (
          <div className="flex min-w-0 items-center gap-2">
            <span
              className={"size-2 shrink-0 rounded-full " + pick(dots, stages.indexOf(column.id))}
            />
            {column.title}
            {view === "Pipeline" && (
              <span className="text-xs font-normal text-muted-foreground">
                {money(
                  column.items.reduce((sum, row) => sum + row.amount, unloaded.get(column.id) ?? 0),
                )}
              </span>
            )}
          </div>
        )}
        canMove={(row, to, from) => {
          if (scenario === "Restricted" && row.n % 2 === 0) return false;
          if (view === "Delivery" && to === "Done") return from === "In Review" || from === "Done";
          if (view === "Recruiting")
            return from !== "Hired" && (to !== "Hired" || from === "Offer");
          return true;
        }}
        beforeMove={async (move, row) =>
          move.to !== "Lost" || window.confirm("Mark " + row.title + " as lost?")
        }
        {...(scenario === "Read only" ? {} : { onMove: save })}
      />
      <dialog
        ref={modal}
        className="fixed inset-0 m-auto w-96 max-w-[92vw] space-y-4 rounded-xl border bg-popover p-6 text-popover-foreground shadow-lg backdrop:bg-black/40"
        aria-label="Record details"
      >
        {detail && (
          <>
            <p className="text-xs text-muted-foreground">
              {detail.stage} / {detail.owner}
            </p>
            <h2 className="text-lg font-semibold">{detail.title}</h2>
            <p className="text-sm">
              {view === "Pipeline"
                ? money(detail.amount) +
                  " · Annual contract. " +
                  pick(
                    [
                      "Confirm procurement timeline with finance.",
                      "Share a rollout plan with the operations team.",
                      "Send revised pricing for the annual term.",
                    ],
                    detail.n,
                  )
                : view === "Recruiting"
                  ? "Panel notes and references are visible to the hiring team."
                  : "MK-" + (384 + detail.n) + " · Release 2.4"}
            </p>
            {view === "Delivery" && scenario !== "Read only" && (
              <Button
                variant="outline"
                onClick={() => {
                  setRows((current) =>
                    current.map((row) =>
                      row.id === detail.id ? { ...row, owner: "Ada Lin" } : row,
                    ),
                  );
                  modal.current?.close();
                }}
              >
                Assign to Ada
              </Button>
            )}
          </>
        )}
        <form method="dialog">
          <Button variant="outline" type="submit">
            Close
          </Button>
        </form>
      </dialog>
    </section>
  );
}
