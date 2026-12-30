import { useState } from 'react';

import Minimal from './minimal';
import { Delivery } from './projects';
export default function Start() {
  const [projects, show] = useState(false);

  return (
    <main className="p-4">
      <nav aria-label="Examples" className="flex gap-4 text-sm">
        <button
          type="button"
          aria-pressed={!projects}
          onClick={() => show(false)}
        >
          Account
        </button>
        <button
          type="button"
          aria-pressed={projects}
          onClick={() => show(true)}
        >
          Projects
        </button>
      </nav>
      {projects ? <Delivery /> : <Minimal />}
    </main>
  );
}
