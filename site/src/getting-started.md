# Install MakerKit UI

Start with [a MakerKit starter kit](#with-a-makerkit-starter-kit) or [your own React app](#without-a-starter-kit). Each component guide lists its installation steps, dependencies and required UI controls.

You can [try the examples](/examples) before installing. The `@kit/*` names in these guides resolve inside your app. They are not public npm packages.

## With a MakerKit starter kit

From the repository root, set up the registry once with the GitHub username connected to your MakerKit account. Check which plugins are available for your kit and which are already installed.

```sh
npx @makerkit/cli plugins init
npx @makerkit/cli plugins list
```

Open the component’s **With a MakerKit starter kit** instructions. Check the kit name and major version against the root `package.json`. If a plugin is missing from the list, check the supported versions under **Registry targets**.

Commit or stash local changes before adding plugins. For example, to add a company selector, install [Entity Picker](/docs/entity-picker#with-makerkit).

```sh
npx @makerkit/cli plugins add entity-picker
```

Check for the editable files in `packages/entity-picker/src` and `"@kit/entity-picker": "workspace:*"` in `apps/web/package.json`. If you changed workspace dependencies by hand, run `pnpm install` from the kit root. Restart the development server and [try the company field](#verify-the-installation).

For an example that combines several components, open **Code & setup** in the [explorer](/examples). Use its combined command and omit plugins already installed. For example, Inbox requires Editor. On the Next.js Supabase v4 kit, install both together if both are missing.

```sh
npx @makerkit/cli plugins add editor inbox
```

## Without a starter kit

Start with the MakerKit UI source and a React 19 app with TypeScript and Tailwind CSS 4. You can use your own authentication, database and API. The MakerKit CLI expects a starter kit, so this path uses the source directly.

### 1. Copy the source and install dependencies

Open **Without a starter kit** on the component’s guide. Follow its source list and dependency command. For [Entity Picker](/docs/entity-picker#without-makerkit), copy the contents of `components/entity-picker/src/` from your source checkout to `src/vendor/entity-picker/` in your app. Keep the relative paths intact. The resulting entry point is `src/vendor/entity-picker/index.ts`.

Copy the source files only. The original package manifest uses workspace dependencies. Install the runtime packages shown on the component guide in your app instead. Entity Picker itself only needs React and the controls below.

### 2. Connect your UI controls

Create adapters or reuse existing controls in `src/components/ui/`. Entity Picker expects these named exports.

| File          | Exports                                       |
| ------------- | --------------------------------------------- |
| `button.tsx`  | `Button`                                      |
| `input.tsx`   | `Input`                                       |
| `dialog.tsx`  | `Dialog`, `DialogContent`, `DialogTitle`      |
| `popover.tsx` | `Popover`, `PopoverTrigger`, `PopoverContent` |

The components use Base UI conventions. For example, Entity Picker passes a button to `PopoverTrigger` through its `render` prop. If your trigger uses `asChild`, adapt the trigger in your wrapper. Forward the ref and preserve keyboard focus when the popover closes. An import alias alone cannot change the component’s props.

### 3. Configure imports

Merge the paths from the component guide into the TypeScript config used by your app. For this example the config lives at the project root.

```json
{
  "compilerOptions": {
    "paths": {
      "@kit/entity-picker": ["./src/vendor/entity-picker/index.ts"],
      "@kit/ui/*": ["./src/components/ui/*"]
    }
  }
}
```

The bundler must resolve the same imports. Next.js reads TypeScript paths. In Vite versions with TypeScript path support, enable this option in your existing Vite config.

```ts
import { defineConfig } from 'vite';

export default defineConfig({
  resolve: { tsconfigPaths: true },
});
```

For other bundlers, configure the equivalent aliases. If you already use these names, change the imports in the copied files to match your project.

### 4. Include the styles

Check that Tailwind scans the copied files. If you specify source directories explicitly, add the following to `src/styles.css`. Adjust the relative paths for other stylesheet locations.

```css
@source "./vendor";
@source "./components/ui";
```

Map the theme colors your controls use, including `background`, `foreground`, `border`, `input`, `muted` and `ring`. Keep one copy of React and React DOM. Restart your dev server after changing aliases.

## Verify the installation

Save this as `company-field.tsx`, import `CompanyField` into a page and render `<CompanyField />`.

```tsx
'use client';

import { useState } from 'react';

import { EntityPicker, entityOption } from '@kit/entity-picker';

const companies = [{ id: 'acme', label: 'Acme Studio' }];

export function CompanyField() {
  const [company, setCompany] = useState<string | null>(null);
  return (
    <EntityPicker
      {...entityOption}
      label="Company"
      options={companies}
      value={company}
      onChange={setCompany}
      clearable
    />
  );
}
```

Open **Company**, select **Acme Studio** and clear the selection. Run your app’s type check and production build. If TypeScript resolves a module but the browser cannot load it, check the bundler aliases. If the field opens but looks unstyled, check Tailwind’s source paths and theme tokens.

## Choose a starting point

| I want to build  | Start with                                                | Add when needed                                                                                                    |
| ---------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| A support desk   | [Inbox](/docs/inbox) and [Editor](/docs/editor)           | [Entity Picker](/docs/entity-picker) for assignees and [Notification Center](/docs/notification-center) for alerts |
| A sales pipeline | [Data Table](/docs/data-table) and [Kanban](/docs/kanban) | [Filters](/docs/filters) for saved views and [Metrics](/docs/metrics) for totals                                   |
| A booking app    | [Calendar](/docs/calendar)                                | [Properties](/docs/properties) for booking details and [Timeline](/docs/timeline) for history                      |
| A CRM import     | [Import & Export](/docs/importer)                         | [Workflow Builder](/docs/workflow-builder) for routing approved records                                            |
| An invoice form  | [Money Input](/docs/money-input)                          | [Editor](/docs/editor) for payment terms                                                                           |

## Render a conversation

After [installing Inbox and Editor](/docs/inbox#install), save this as `support-thread.tsx` beside a page in your app. The component renders one local message. It needs a parent with a defined height so the thread can scroll.

```tsx
'use client';

import { ConversationThread, type Message } from '@kit/inbox/conversation';

const messages: Message[] = [
  {
    id: 'question-1',
    at: '2026-12-03T10:30:00Z',
    author: { id: 'maya', name: 'Maya Patel', role: 'customer' },
    visibility: 'shared',
    parts: [{ type: 'text', text: 'Can we switch to annual billing?' }],
  },
];

export function SupportThread() {
  return (
    <div className="h-96">
      <ConversationThread viewerId="agent" messages={messages} />
    </div>
  );
}
```

Import `SupportThread` into the page and render `<SupportThread />`. You should see Maya’s question. Change `viewerId` to `"maya"` to check outgoing message alignment. The viewer ID controls presentation. Your server decides which messages the viewer can read.

## Connect your app

1. Load the signed-in user and current team with the kit or your own authentication service. Check access to the conversation before reading its messages.
2. Replace the sample array with the authorized rows from your loader. Preserve message IDs and order. Keep staff notes and staff-only attachments out of customer responses.
3. [Add the queue and composer](/docs/inbox#add-support-to-an-existing-saas-workspace). Pass client callbacks that call your server and refresh the thread after a confirmed save.
4. [Try the desk](/examples/shared-inbox). Add a note, send a reply and open **Customer view**. Repeat the same steps in your app using two accounts. Inspect the customer response to verify that it contains no staff data.

If you use Stack, follow the [Shared Inbox quickstart](https://makerkit.dev/docs/stack/shared-inbox/quickstart) to open a ticket and send your first reply in a local database.
