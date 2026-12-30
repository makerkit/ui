import type { ComponentType } from 'react';
export type Story = {
  href?: string;
  name: string;
  prompt?: string;
  render: ComponentType;
};
export type Item = {
  id: string;
  title: string;
  packageName: string;
  description: string;
  stories: Story[];
};

// The full explorer shares the composed pipeline. Standalone installs keep their own stories.
export function sharedDeals(items: Item[]) {
  function findDeals(id: string) {
    return items
      .find((item) => item.id === id)
      ?.stories.find((story) => story.name === 'Deals');
  }

  const deals = findDeals('entity-picker') ?? findDeals('filters');
  if (!deals) return items;

  return items.map((item) => {
    if (item.id !== 'data-table' && item.id !== 'filters') return item;

    return {
      ...item,
      stories: item.stories.flatMap((story) => {
        if (story.name !== 'Deals') return [story];
        if (item.id === 'filters') return [deals];
        return [deals, { ...story, name: 'Quick filters' }];
      }),
    };
  });
}
