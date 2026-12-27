import type { APIRoute } from 'astro';

import { catalog } from '../../catalog';

export const prerender = false;

// The marketing gallery only needs public names, guide IDs and embed paths.
const groups = catalog
  .map(({ id, title, items }) => ({
    id,
    title,
    items: items.map(({ name, slug }) => ({ name, slug })),
  }))
  .sort((a, b) => a.title.localeCompare(b.title));

export const GET: APIRoute = () =>
  Response.json(groups, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=300',
    },
  });
