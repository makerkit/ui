# Global Search

> **v1 Alpha** · This API may change before v1 is stable. Review updates against your local edits before deploying.

**Built with** React 19, Lucide icons and the host Button, Input and Dialog controls. Use Global Search to navigate across record types. For a form field that assigns a person or saves a record ID, use Entity Picker.

Try the full-page [support desk example](https://ui.makerkit.dev/screens/support). Press Ctrl/⌘ K and search for a customer or a queue to open it.

Use `renderEmpty={({ query, clear }) => …}` to customize the message when no results match. The callback runs after loading finishes without errors. Calling `clear()` resets the query and source filter and focuses the search input.

## Installation

Run `npx @makerkit/cli plugins add global-search` at the kit root. Include the editable package in the Tailwind source scan. Keep the loader, navigation and authorization in the application.

## Search two local lists

Mount one search trigger in the application header. Click it or press **⌘ K** on Mac or **Ctrl K** on Windows and Linux. Search for Northstar, move between results with the arrow keys, and use Enter to open a result.

```tsx
'use client';
import { useState } from 'react';

import { GlobalSearch, type SearchSource } from '@kit/global-search';

const sources: SearchSource[] = [
  {
    id: 'accounts',
    label: 'Companies',
    items: [{ id: '1', title: 'Northstar Labs' }],
  },
  {
    id: 'contacts',
    label: 'People',
    items: [{ id: '1', title: 'Ada Lin', description: 'Northstar Labs' }],
  },
];

export default function Workspace() {
  const [record, setRecord] = useState('');

  return (
    <header>
      <GlobalSearch
        scopeKey="studio:alex:access-v3"
        sources={sources}
        getActions={() => [{ id: 'history', label: 'View activity' }]}
        onSelect={({ sourceId, item }, actionId) =>
          setRecord([sourceId, item.id, actionId ?? 'details'].join('/'))
        }
      />
      <output>{record}</output>
    </header>
  );
}
```

Pass only complete, authorized local collections through `items`. Every query token must appear in the title, description or optional keywords. Exact titles rank ahead of prefixes, other title matches and metadata matches. Results retain source order within each rank. IDs must be stable and unique within a source. Each source needs a unique ID. The same record ID can appear under multiple sources.

## Connect a remote source

Mix local and remote sources in one array. Keep the array and loaders stable for the current scope. Search calls each active remote source independently with a normalized query, a per-source limit and an abort signal. An empty query requests initial suggestions when recent results are absent or a source is selected.

```ts
import type { SearchSource } from '@kit/global-search';

export const tickets: SearchSource = {
  id: 'tickets',
  label: 'Tickets',
  async load({ query, limit, signal }) {
    const params = new URLSearchParams({ q: query, limit: String(limit) });
    const response = await fetch('/api/search/tickets?' + params, { signal });
    if (!response.ok) throw new Error('Ticket search unavailable');
    return response.json();
  },
};
```

Implement this endpoint in your application. Return an ordered array of `{ id, title, description? }` hits. Authorize each request against the current actor, tenant and permissions before ranking or limiting records. Bound the requested limit on the server. Leave private fields and search-only metadata on the server. Reauthorize the destination when the user opens a result.

The default limit is six matches per source. Set `limit` to a positive integer and `debounce` to a delay in milliseconds for nonempty remote queries (default 160). Switching queries, sources or scopes cancels pending work. Late results from obsolete requests are ignored. A failure offers a retry for just that source while other results remain available. See [Support lookup](https://ui.makerkit.dev/examples/global-search-support-lookup) for a simulated failure and a team switch.

## Keep recents and actions scoped

Pass the latest authorized `recent` matches in display order as `{ sourceId, item }` pairs. The blank All view shows them up to the configured limit. Update the list in the app after a successful navigation. Change `scopeKey` with the actor, tenant and access revision, and drop obsolete recent records and app caches at the same time. Scope changes dismiss the dialog. The component stores nothing in browser storage.

Return permitted `{ id, label }` actions from `getActions(match)`. Selecting one passes its ID to `onSelect(match, actionId)`. Alt+Enter runs the first action. An ordinary click or Enter passes no action ID. The dialog closes on selection. Use the callback to navigate or begin a separate review flow. Keep mutations, confirmation and error recovery in that flow. See [Workspace search](https://ui.makerkit.dev/examples/global-search-workspace-search) for activity details and recent records.

## Customize the launcher

- Set `label` to the accessible launcher and input name. Use `translate(label)` for built-in messages and supply source and action labels in the user's language.
- Pass `trigger={<Button variant="outline" />}` to replace the host Dialog trigger. A custom component must forward props, children and the ref to one focusable element.
- Set `shortcut={false}` for a secondary trigger. The shortcut leaves editable controls and other dialogs alone. Escape dismisses search.
- Use `renderIcon(match)` for decorative content. Return `undefined` for the default icon. Use `className` for additional dialog styles and target the `global-search` and `search-result` data slots.
- Use `@kit/global-search/model` for pure query normalization, local matching and source-scoped result identity.
