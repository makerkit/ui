'use client';
import { useRef, useEffect } from 'react';

import {
  type AttachmentOptions,
  type ImageOptions,
  type Suggestion,
  type MentionSource,
} from '@kit/editor';
import { useEntitySearch, type Source } from '@kit/entity-picker';

import { owners } from '../kanban-preview/fixtures';
export const delay = (ms = 450) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));
export const directory: Suggestion[] = [
  {
    entityType: 'user',
    id: 's1',
    label: 'Sarah Chen',
    description: 'Product design',
  },
  {
    entityType: 'user',
    id: 's2',
    label: 'Sarah Chen',
    description: 'Customer success',
  },
  { entityType: 'user', id: 'm1', label: 'Mei 林', description: 'Engineering' },
  ...owners.slice(0, 3).map((label, i) => ({
    entityType: 'user',
    id: 'user-' + i,
    label,
    description: 'Sales',
  })),
  {
    entityType: 'company',
    id: 'fjord',
    label: 'Fjord Labs',
    description: 'Company',
  },
  {
    entityType: 'deal',
    id: 'renewal',
    label: 'Fjord renewal',
    description: 'Deal · $48,000',
  },
  {
    entityType: 'issue',
    id: '142',
    label: 'MK-142',
    description: 'Keyboard navigation',
  },
  {
    entityType: 'issue',
    id: '157',
    label: 'MK-157',
    description: 'Search indexing',
  },
];
function mentions(trigger: string, people = directory): MentionSource {
  let failNextPage = true;

  const source: Source<Suggestion> = {
    scopeKey: 'workspace-1:actor-3:v2',
    getId: (item) => item.entityType + ':' + item.id,
    getLabel: (item) => item.label,
    debounce: 90,
    async loadOptions({ search, page }) {
      await delay(page > 1 || search === 's' ? 500 : 70);
      if (search === 'offline') throw Error('Offline');

      if (page > 1 && failNextPage) {
        failNextPage = false;
        throw Error('Connection lost');
      }

      const matches = people.filter(
        (item) =>
          (trigger === '#') === (item.entityType === 'issue') &&
          item.label.toLowerCase().includes(search.toLowerCase()),
      );

      return {
        options: matches.slice((page - 1) * 50, page * 50),
        more: matches.length > page * 50,
      };
    },
  };

  return {
    trigger,
    useResults(query, enabled) {
      const { items, status, retry, more, loadMore } = useEntitySearch(
        source,
        query,
        enabled,
      );

      return {
        items,
        status: status === 'failed' ? 'error' : status,
        retry,
        more,
        loadMore,
      };
    },
  };
}
export const sources = [mentions('@'), mentions('#')];
export function reviewerSources() {
  return [
    mentions('@', [
      ...directory,
      ...Array.from({ length: 51 }, (_, i) => ({
        id: 'reviewer-' + i,
        label: 'Reviewer ' + (i + 1),
        entityType: 'user',
      })),
    ]),
    mentions('#'),
  ];
}
const attempted = new WeakSet<File>();
export const attachments: AttachmentOptions = {
  async upload(file, { signal, progress }) {
    for (const percent of [20, 50, 80, 100]) {
      await delay(180);
      signal.throwIfAborted();
      progress(percent);
    }

    if (file.name.startsWith('fail') && !attempted.has(file)) {
      attempted.add(file);
      throw Error('Retry');
    }

    return 'upload-' + file.size + '-' + file.lastModified;
  },
};
export function useImages(): ImageOptions {
  const urls = useRef(new Map<string, string>());

  useEffect(
    () => () => {
      for (const url of urls.current.values()) URL.revokeObjectURL(url);
      urls.current.clear();
    },
    [],
  );

  return {
    async upload(file, context) {
      if (
        !['image/png', 'image/jpeg', 'image/gif', 'image/webp'].includes(
          file.type,
        )
      )
        throw Error('Unsupported image');

      await attachments.upload(file, context);
      context.signal.throwIfAborted();
      const id = 'shot-' + crypto.randomUUID();
      urls.current.set(id, URL.createObjectURL(file));
      return id;
    },
    resolve: (asset) => urls.current.get(asset.id) ?? null,
  };
}
export function Avatar({ name }: { name: string }) {
  return (
    <span
      aria-hidden
      className="bg-muted text-muted-foreground grid size-8 shrink-0 place-items-center rounded-full text-xs font-semibold"
    >
      {name
        .split(' ')
        .map((s) => s[0])
        .join('')}
    </span>
  );
}
