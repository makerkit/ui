import type { ComponentType } from 'react';

import { sharedDeals } from '../../previews/explorer/catalog';
import { components, isPublished } from '../../tools/component.mjs';
import { playgrounds } from './playgrounds';

type Story = { name: string; render: ComponentType; prompt?: string };

const stories = import.meta.glob<{ default: Story[] }>(
  '../../previews/*/stories.tsx',
  { eager: true },
);

const guides = import.meta.glob<string>('../../components/*/README.md', {
  eager: true,
  query: '?raw',
  import: 'default',
});

// Only publish registry entries with an interactive usage guide.
const entries = components
  .filter(isPublished)
  .filter(({ id }) => Object.hasOwn(playgrounds, id))
  .map(({ id, title, description, packageName }) => ({
    id,
    title,
    description,
    packageName,
    stories: stories['../../previews/' + id + '/stories.tsx']!.default,
  }));

const slugify = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const aliases: Record<string, string> = {
  'form-studio-form-studio': 'form-studio',
  'inbox-complete-shared-inbox': 'shared-inbox',
  'calendar-studio-equipment': 'studio-booking',
  'calendar-crm-calendar': 'sales-pipeline',
  'workflow-builder-stack-forms-routing': 'lead-routing',
  'importer-crm-contacts': 'contact-import',
  'notification-center-stack-forms': 'form-notifications',
};
export const plugins = entries.map(({ id, packageName }) => ({
  id,
  packageName,
}));
export const catalog = sharedDeals(entries).map(
  ({ stories: examples, ...item }) => {
    const guide = guides['../../components/' + item.id + '/README.md']!;
    const snippet = guide.match(/```tsx?\s*\n([\s\S]*?)```/)?.[1]?.trim();

    const items = examples.map(({ name, prompt, render }) => {
      const id = item.id + '-' + slugify(name);

      const source = entries.find((entry) =>
        entry.stories.some((s) => s.render === render),
      )!;

      return {
        name,
        slug: aliases[id] ?? id,
        prompt: prompt ?? 'Use ' + item.packageName,
        source: source.id,
        index: source.stories.findIndex((s) => s.render === render),
      };
    });

    return { ...item, items, snippet };
  },
);
export type Family = (typeof catalog)[number];
export type Example = Family['items'][number];
export const examples = catalog.flatMap((family) =>
  family.items.map((example) => ({ family, example })),
);
if (
  new Set(examples.map(({ example }) => example.slug)).size !== examples.length
)
  throw Error('Duplicate example slug');
