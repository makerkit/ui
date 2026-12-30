'use client';
import { useState, useEffect } from 'react';

import { Lab } from './lab';
import Minimal from './minimal';
import { Delivery } from './projects';
import { Deals } from './workspace';
export default function Demo() {
  const [tab, select] = useState('Account');
  const [dark, toggle] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    document.documentElement.classList.toggle('light', !dark);
  }, [dark]);

  const renderTab = () => {
    if (tab === 'Deals') return <Deals />;

    if (tab === 'Projects') return <Delivery />;

    return <Lab />;
  };

  return (
    <main className="bg-background text-foreground min-h-dvh">
      <nav className="flex flex-wrap items-center gap-2 border-b px-4 py-3 text-sm">
        <strong className="me-3">Entity Picker</strong>
        {['Account', 'Deals', 'Projects', 'Scenarios'].map((name) => (
          <button
            type="button"
            key={name}
            aria-pressed={name === tab}
            className="aria-pressed:bg-muted rounded-md px-3 py-2"
            onClick={() => select(name)}
          >
            {name}
          </button>
        ))}
        <button className="ms-auto" type="button" onClick={() => toggle(!dark)}>
          {dark ? 'Light' : 'Dark'}
        </button>
      </nav>
      {tab === 'Account' ? (
        <Minimal />
      ) : (
        <div className="p-4">{renderTab()}</div>
      )}
    </main>
  );
}
