import type { APIRoute } from 'astro';

import { integrationPrompt } from '../../../../previews/explorer/integration-prompt';
import { plugins } from '../../catalog';
import { screens } from '../../screens';

export const prerender = false;

// Only expose public display data and the same kit prompt as the source viewer.
const apps = screens.map(
  ({
    slug,
    task,
    outcome,
    highlights,
    build,
    category,
    name,
    team,
    workspace,
    description,
    preview,
    components,
    prompt,
  }) => ({
    slug,
    task,
    outcome,
    highlights,
    build,
    category,
    name,
    team,
    workspace,
    description,
    preview: preview ?? '',
    components: components.map(({ id, title }) => ({ id, title })),
    prompt: integrationPrompt(name, prompt, plugins, 'kit'),
  }),
);

export const GET: APIRoute = () =>
  Response.json(apps, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=300',
    },
  });
