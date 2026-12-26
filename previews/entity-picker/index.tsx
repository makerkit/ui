"use client";
import { useState, useEffect } from "react";
import { Lab } from "./lab";
import Minimal from "./minimal";
import { Delivery } from "./projects";
import { Deals } from "./workspace";
export default function Demo() {
  const [tab, select] = useState("Account");
  const [dark, toggle] = useState(false);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.classList.toggle("light", !dark);
  }, [dark]);
  return (
    <main className="min-h-dvh bg-background text-foreground">
      <nav className="flex flex-wrap items-center gap-2 border-b px-4 py-3 text-sm">
        <strong className="me-3">Entity Picker</strong>
        {["Account", "Deals", "Projects", "Scenarios"].map((name) => (
          <button
            type="button"
            key={name}
            aria-pressed={name === tab}
            className="rounded-md px-3 py-2 aria-pressed:bg-muted"
            onClick={() => select(name)}
          >
            {name}
          </button>
        ))}
        <button className="ms-auto" type="button" onClick={() => toggle(!dark)}>
          {dark ? "Light" : "Dark"}
        </button>
      </nav>
      {tab === "Account" ? (
        <Minimal />
      ) : (
        <div className="p-4">
          {tab === "Deals" ? <Deals /> : tab === "Projects" ? <Delivery /> : <Lab />}
        </div>
      )}
    </main>
  );
}
