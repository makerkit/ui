"use client";
import { useEffect, useState } from "react";
import { Moon, Sun, Table2 } from "lucide-react";
import { Pipeline, field } from "./crm";
import Minimal from "./minimal";
import { Ledger, Accounts, Lab } from "./operations";
export default function Tables() {
  const [view, setView] = useState("Deals");
  const [dark, setDark] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.classList.toggle("light", !dark);
    setReady(true);
  }, [dark]);
  return (
    <main data-table-ready={ready} className="min-h-dvh bg-background text-foreground">
      <nav
        aria-label="Examples"
        className="flex flex-wrap items-center gap-3 border-b px-4 py-3 text-sm md:px-8"
      >
        <span className="me-4 flex items-center gap-2 font-semibold tracking-tight">
          <span className="rounded-md bg-primary p-1.5 text-primary-foreground">
            <Table2 size={16} />
          </span>
          MakerKit <span className="font-normal text-muted-foreground">/ Data Table</span>
        </span>
        <div className="flex flex-wrap gap-1">
          {["Deals", "Transactions", "Customers", "Scenarios", "Minimal"].map((s) => (
            <button
              key={s}
              className="rounded-md px-2.5 py-1.5 text-xs font-medium hover:bg-muted aria-pressed:bg-muted"
              aria-pressed={s === view}
              onClick={() => setView(s)}
            >
              {s}
            </button>
          ))}
        </div>
        <a className="ms-auto text-xs hover:underline" href="/kanban">
          Kanban ↗
        </a>
        <button className={field} aria-label="Toggle dark mode" onClick={() => setDark(!dark)}>
          {dark ? <Sun size={15} /> : <Moon size={15} />}
        </button>
      </nav>
      <div className="mx-auto max-w-[1800px] p-4 md:p-8">
        {view === "Deals" ? (
          <Pipeline />
        ) : view === "Transactions" ? (
          <Ledger />
        ) : view === "Customers" ? (
          <Accounts />
        ) : view === "Minimal" ? (
          <Minimal />
        ) : (
          <Lab />
        )}
      </div>
    </main>
  );
}
