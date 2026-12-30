# Install MakerKit UI

> **v1 Alpha** · Component APIs and installation steps may change before the stable release.

**Choose one installation method.** Use the [MakerKit CLI in a starter kit](#with-a-makerkit-starter-kit) or [shadcn in a standalone React app](#with-shadcn). Both install editable source. If you maintain your own UI controls, see [manual installation](#manual-installation).

MakerKit UI uses the [MIT license](/license). MakerKit starter kits and third-party dependencies have their own licenses.

Already have an earlier copy? Read the [changelog](/changelog) before updating. Commit your edits, review the incoming changes and test the affected workflows.

## With shadcn

These commands are for standalone apps. In a [MakerKit starter kit](#with-a-makerkit-starter-kit), `shadcn add @makerkit/…` can prompt you to overwrite shared controls and leave unresolved `@/components/…` imports.

You’ll need React 19, TypeScript, Tailwind CSS 4 and [shadcn Base UI](https://ui.shadcn.com/docs/installation). We tested the Nova style with the default aliases. You don’t need a MakerKit account.

### 1. Add the registry once

Run this in the folder containing `components.json`. It tells shadcn where to find MakerKit components and keeps your existing registries.

```sh
npx shadcn@4.24.1 registry add "@makerkit=https://ui.makerkit.dev/r/{name}.json"
```

### 2. Install a component

Try [Entity Picker](/docs/entity-picker#with-shadcn) to add a searchable company field. Run this in the same folder.

```sh
npx shadcn@4.24.1 add @makerkit/entity-picker
```

The CLI installs the component, its UI controls and its dependencies. To add another component, copy the command from its guide. You can also [browse the examples](/examples).

### 3. Import it in your app

```tsx
import { EntityPicker, entityOption } from '@/components/entity-picker';
```

The guides use the original source aliases. For MakerKit CLI installs, change component imports from `@kit/<name>` to `@kit/ui/plugins/<name>`. Leave shared controls such as `@kit/ui/button` unchanged. After a shadcn install, use `@/components/` instead. Keep the rest of the path, including subpaths like `editor/render`.

## Verify the installation

Save this as `company-field.tsx` and render `<CompanyField />` on a page. For the MakerKit CLI, import from `@kit/ui/plugins/entity-picker`. For a manual install, use `@kit/entity-picker`.

```tsx
'use client';

import { EntityPicker, entityOption } from '@/components/entity-picker';
import { useState } from 'react';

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

## With a MakerKit starter kit

Use the MakerKit CLI from the kit root, even if you see a `components.json` in `packages/ui`. The CLI reuses your existing `@kit/ui` controls. Skip `plugins init` if you’ve already set it up. When prompted, use the GitHub username linked to MakerKit.

```sh
npx @makerkit/cli plugins init
npx @makerkit/cli plugins list
```

If [Entity Picker](/docs/entity-picker#with-makerkit) is available and not already installed, commit or stash your changes and run

```sh
npx @makerkit/cli plugins add entity-picker
```

Restart your dev server. The source is in `packages/ui/src/plugins/entity-picker`. The CLI registers exports and runtime dependencies in `packages/ui/package.json`. Use `@kit/ui/plugins/entity-picker` in the [company field example](#verify-the-installation).

For an example that combines several components, open **Code & setup** in the [explorer](/examples). Use its combined command and omit plugins already installed. For example, Inbox requires Editor. Install both together if both are missing.

```sh
npx @makerkit/cli plugins add editor inbox
```

## Choose a starting point

For components that use tooltips, wrap your app in `TooltipProvider` from `@/components/ui/tooltip` when using shadcn. The Forms component requires ES2023 array support in your browser and TypeScript libraries.

| I want to build  | Start with                                                | Add when needed                                                                                                    |
| ---------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| A support desk   | [Inbox](/docs/inbox) and [Editor](/docs/editor)           | [Entity Picker](/docs/entity-picker) for assignees and [Notification Center](/docs/notification-center) for alerts |
| A sales pipeline | [Data Table](/docs/data-table) and [Kanban](/docs/kanban) | [Filters](/docs/filters) for saved views and [Metrics](/docs/metrics) for totals                                   |
| A booking app    | [Calendar](/docs/calendar)                                | [Properties](/docs/properties) for booking details and [Timeline](/docs/timeline) for history                      |
| A CRM import     | [Import & Export](/docs/importer)                         | [Workflow Builder](/docs/workflow-builder) for routing approved records                                            |
| An invoice form  | [Money Input](/docs/money-input)                          | [Editor](/docs/editor) for payment terms                                                                           |

## Render a conversation

After [installing Inbox and Editor](/docs/inbox#install), save this as `support-thread.tsx` beside a page in your app. For the MakerKit CLI, import from `@kit/ui/plugins/inbox/conversation`. For a manual install, use `@kit/inbox/conversation`. The component renders one local message. It needs a parent with a defined height so the thread can scroll.

```tsx
'use client';

import {
  ConversationThread,
  type Message,
} from '@/components/inbox/conversation';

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

<div id="without-a-starter-kit"></div>

## Manual installation

Use these steps only if you want to copy the files and connect your own controls. If you used either CLI, skip this section.

<div id="get-the-source"></div>

Start with a checkout of the [MakerKit UI repository](https://github.com/makerkit/ui) and a React 19 app with TypeScript and Tailwind CSS 4. If you don’t have repository access, use [shadcn](#with-shadcn) to get the editable files.

### 1. Copy the source and install dependencies

Open **Manual installation** on the component’s guide. Follow its source list and dependency command. For [Entity Picker](/docs/entity-picker#without-makerkit), copy the contents of `components/entity-picker/src/` from your source checkout to `src/vendor/entity-picker/` in your app. Keep the relative paths intact. The resulting entry point is `src/vendor/entity-picker/index.ts`.

Include a copy of the [MIT notice](/license) with the source files. The original package manifest uses workspace dependencies. Install the runtime packages shown on the component guide in your app instead. Entity Picker itself only needs React and the controls below.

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
