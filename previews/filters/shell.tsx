import { useEffect, useState, type ReactNode } from "react";
import { ListFilter, Moon, Sun } from "lucide-react";
export function Examples({ examples }: { examples: Record<string, ReactNode> }) {
  const [selected, select] = useState(Object.keys(examples)[0]!);
  const [dark, toggle] = useState(false);
  const [ready, set] = useState(false);
  useEffect(() => {
    const html = document.documentElement;
    html.classList.toggle("dark", dark);
    html.classList.toggle("light", !dark);
    set(true);
  }, [dark]);
  return (
    <main data-filters-ready={ready} className="min-h-dvh bg-background text-foreground">
      <nav
        aria-label="Filter examples"
        className="flex flex-wrap items-center gap-2 border-b px-4 py-3 text-sm md:px-8"
      >
        <span className="me-3 flex items-center gap-2 font-semibold tracking-tight">
          <span className="rounded-md bg-primary p-1.5 text-primary-foreground">
            <ListFilter size={16} />
          </span>
          MakerKit <span className="font-normal text-muted-foreground">/ Filters</span>
        </span>
        <button
          type="button"
          className="ms-auto rounded-md border p-2 md:order-last"
          aria-label="Toggle dark mode"
          onClick={() => toggle(!dark)}
        >
          {dark ? <Sun size={15} /> : <Moon size={15} />}
        </button>
        <div className="flex min-w-0 gap-1 overflow-x-auto">
          {Object.keys(examples).map((name) => (
            <button
              key={name}
              type="button"
              className="shrink-0 rounded-lg px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-muted aria-pressed:bg-muted aria-pressed:text-foreground"
              aria-pressed={name === selected}
              onClick={() => select(name)}
            >
              {name}
            </button>
          ))}
        </div>
      </nav>
      <div className="mx-auto max-w-[1680px] p-4 md:p-8" key={selected}>
        {examples[selected]}
      </div>
    </main>
  );
}
