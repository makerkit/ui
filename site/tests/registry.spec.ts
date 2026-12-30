import { readFileSync } from 'node:fs';

import { expect, test } from '@playwright/test';

import { components, isPublished } from '../../tools/component.mjs';

test('shadcn index serves every standalone component and its dependencies', async ({
  request,
}) => {
  const license = readFileSync(
    new URL('../../LICENSE', import.meta.url),
    'utf8',
  ).trim();

  const response = await request.get('/r/registry.json');
  expect(response.ok()).toBe(true);
  expect(response.headers()['content-type']).toContain('application/json');
  const index = await response.json();
  expect(index.name).toBe('@makerkit');
  const names = components.filter(isPublished).map(({ id }) => id);
  expect(index.items.map((item: { name: string }) => item.name)).toEqual(names);

  for (const entry of index.items) {
    const result = await request.get('/r/' + entry.name + '.json');
    expect(result.ok(), entry.name).toBe(true);
    const item = await result.json();
    expect(item).toMatchObject(entry);
    expect(item.files.length).toBeGreaterThan(0);

    const entryPoint = item.files.find(
      (file: { path: string }) => file.path === entry.name + '/index.ts',
    );

    expect(entryPoint?.content).toContain(license);

    for (const file of item.files) {
      expect(file.target).toBe('@components/' + file.path);
      expect(file.path.startsWith(entry.name + '/')).toBe(true);
      expect(file.path).toMatch(/\.tsx?$/);
      expect(file.content).not.toMatch(/(?:from\s*|import\s*\(?)['"]@kit\//);
    }

    for (const dep of item.registryDependencies) {
      if (dep.startsWith('@makerkit/')) expect(names).toContain(dep.slice(10));
    }
  }
});

test('kit URLs serve workspace items and keep standalone aliases out of kit source', async ({
  request,
}) => {
  for (const id of ['editor', 'inbox']) {
    const response = await request.get(
      '/r/kits/next-supabase/v4/' + id + '.json',
    );

    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('application/json');
    const item = await response.json();
    expect(item.name).toBe(id);
    expect(item.meta.workspacePackage.kits['next-supabase']).toContain(4);
    expect(item.registryDependencies).toEqual(id === 'inbox' ? ['editor'] : []);

    for (const file of item.files) {
      expect(file.target.startsWith('packages/' + id + '/')).toBe(true);

      if (file.target.includes('/src/'))
        expect(file.content).not.toContain('@/components/');
    }
  }

  for (const path of ['next-supabase/v3/inbox', 'next-supabase/v4/feedback']) {
    expect((await request.get('/r/kits/' + path + '.json')).status()).toBe(404);
  }
});

test('Form Studio publication covers the catalog, direct URLs and registry files', async ({
  request,
}) => {
  const enabled = process.env.NEXT_PUBLIC_ENABLE_FORM_STUDIO === 'true';
  const variants = await (await request.get('/api/variants')).json();
  const ids = variants.map(({ id }: { id: string }) => id);
  expect(ids).toContain('forms');
  expect(ids).toContain('form-review');
  expect(ids.includes('form-studio')).toBe(enabled);

  for (const path of [
    '/components/form-studio',
    '/docs/form-studio',
    '/examples/form-studio',
    '/embed/form-studio',
    '/examples/form-studio-start-from-scratch',
    '/r/form-studio.json',
    '/r/kits/next-supabase/v4/form-studio.json',
  ]) {
    expect((await request.get(path)).status(), path).toBe(enabled ? 200 : 404);
  }

  if (!enabled) {
    expect(JSON.stringify(variants)).not.toContain('form-studio');

    for (const path of ['/', '/docs/forms', '/docs/form-review']) {
      const result = await request.get(path);
      expect(result.status()).toBe(200);
      expect(await result.text()).not.toContain('/form-studio');
    }
  }
});
