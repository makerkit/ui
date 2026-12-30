'use client';
import { Moon, Sun, Table2 } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Pipeline, field } from './crm';
import Minimal from './minimal';
import { Ledger, Accounts, Lab, CrmToolbar } from './operations';
export default function Tables() {
  const [view, setView] = useState('Deals');
  const [dark, setDark] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    document.documentElement.classList.toggle('light', !dark);
    setReady(true);
  }, [dark]);

  const renderView = () => {
    if (view === 'Deals') return <Pipeline />;

    if (view === 'Transactions') return <Ledger />;

    if (view === 'Customers') return <Accounts />;
    if (view === 'CRM toolbar') return <CrmToolbar />;

    if (view === 'Minimal') return <Minimal />;

    return <Lab />;
  };

  return (
    <main
      data-table-ready={ready}
      className="bg-background text-foreground min-h-dvh"
    >
      <nav
        aria-label="Examples"
        className="flex flex-wrap items-center gap-3 border-b px-4 py-3 text-sm md:px-8"
      >
        <span className="me-4 flex items-center gap-2 font-semibold tracking-tight">
          <span className="bg-primary text-primary-foreground rounded-md p-1.5">
            <Table2 size={16} />
          </span>
          MakerKit{' '}
          <span className="text-muted-foreground font-normal">
            / Data Table
          </span>
        </span>
        <div className="flex flex-wrap gap-1">
          {[
            'Deals',
            'Transactions',
            'Customers',
            'CRM toolbar',
            'Scenarios',
            'Minimal',
          ].map((s) => (
            <button
              key={s}
              className="hover:bg-muted aria-pressed:bg-muted rounded-md px-2.5 py-1.5 text-xs font-medium"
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
        <button
          className={field}
          aria-label="Toggle dark mode"
          onClick={() => setDark(!dark)}
        >
          {dark ? <Sun size={15} /> : <Moon size={15} />}
        </button>
      </nav>
      <div className="mx-auto max-w-[1800px] p-4 md:p-8">{renderView()}</div>
    </main>
  );
}
