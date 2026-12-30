import { Moon, Sun } from 'lucide-react';
import { useEffect, useState, type ComponentType } from 'react';

import { Button } from '@kit/ui/button';

import Expense from './expense';
import Finance from './finance';
import { Lab } from './lab';
import { Task } from './task';
import { Workspace, type GridProps } from './workspace';
const tabs = ['Deals', 'Task', 'Invoice', 'Expense', 'Playground'];
export function Gallery({ Table }: { Table?: ComponentType<GridProps> }) {
  const [ready, setReady] = useState(false);
  const [tab, select] = useState('Deals');

  useEffect(() => {
    function followLink() {
      select(
        tabs.find(
          (name) => '#' + name.toLowerCase() === window.location.hash,
        ) ?? 'Deals',
      );
    }

    followLink();
    window.addEventListener('hashchange', followLink);
    return () => window.removeEventListener('hashchange', followLink);
  }, []);

  const [dark, setDark] = useState(false);

  useEffect(() => {
    setReady(true);
    document.documentElement.classList.toggle('dark', dark);
    document.documentElement.classList.toggle('light', !dark);
  }, [dark]);

  const renderGallery = () => {
    if (tab === 'Deals') {
      return <Workspace {...(Table ? { Table } : {})} />;
    }

    if (tab === 'Task') return <Task />;

    if (tab === 'Invoice') return <Finance />;
    if (tab === 'Expense') return <Expense />;

    return <Lab />;
  };

  return (
    <main
      data-properties-ready={ready}
      className="bg-background text-foreground min-h-dvh"
    >
      <nav
        aria-label="Properties examples"
        className="flex flex-wrap items-center gap-1 border-b px-4 py-3"
      >
        <strong className="me-4 text-sm tracking-tight">Properties</strong>
        {tabs.map((name) => (
          <Button
            type="button"
            key={name}
            size="sm"
            variant={tab === name ? 'secondary' : 'ghost'}
            aria-pressed={tab === name}
            onClick={() => {
              select(name);
              window.history.replaceState(null, '', '#' + name.toLowerCase());
            }}
          >
            {name}
          </Button>
        ))}
        <Button
          className="ms-auto"
          size="sm"
          type="button"
          variant="ghost"
          aria-label={dark ? 'Light mode' : 'Dark mode'}
          onClick={() => setDark(!dark)}
        >
          {dark ? <Sun /> : <Moon />}
        </Button>
      </nav>
      {renderGallery()}
    </main>
  );
}
