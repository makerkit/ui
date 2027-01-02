import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

import { parseSync, Visitor } from 'vite-plus';

import { components, optimizerEntries } from './component.mjs';
import { kitSource, kitItem } from './kit-source.mjs';
import {
  embedMoneyImports,
  imports,
  verifyRegistryImports,
} from './registry-imports.mjs';
import { standaloneItem } from './shadcn.mjs';
import { json } from './shared.mjs';

await test('release notes match the workspace version and packages stay private', () => {
  const manifest = json('package.json');
  const notes = readFileSync('CHANGELOG.md', 'utf8');
  assert.equal(notes.match(/^## (\S+)/m)?.[1], manifest.version);

  for (const pkg of [
    manifest,
    ...components.map(({ source }) => json(source + '/package.json')),
  ]) {
    assert.equal(pkg.private, true, pkg.name);
    assert.equal(pkg.license, 'MIT', pkg.name);
  }
});

// These examples should be copyable into an app. TypeScript checks the symbols,
// while this test prevents a workspace alias or relative import hiding a fork.
await test('customer examples use only public package entry points', () => {
  const examples = {
    'screens/empty-state': [],
    'screens/demo-completion': [],
    'screens/agentic-workspace': ['agentic', 'data-table'],
    'screens/agentic-workspace/conversation': ['agentic'],
    'screens/agentic-workspace/outputs': ['agentic'],
    'screens/agentic-workspace/runs': ['agentic'],
    'screens/agentic-workspace/analysis': ['agentic', 'metrics'],
    'screens/neobank': ['data-table'],
    'screens/neobank/bank': ['approvals'],
    'screens/neobank/forms': ['money-input', 'approvals'],
    'screens/neobank/cards': ['metrics'],
    'screens/neobank/activity': ['filters', 'data-table', 'metrics'],
    'screens/accounting': ['data-table'],
    'screens/accounting/ledger': [],
    'screens/accounting/forms': ['money-input'],
    'screens/accounting/register': ['filters', 'data-table'],
    'screens/accounting/report': ['metrics', 'data-table'],
    'screens/record-views': ['filters'],
    'screens/decision-rules': ['data-table', 'filters', 'logic-engine'],
    'screens/client-portal/handoff': ['filters', 'data-table', 'metrics'],
    'screens/email-marketing/subscribers': ['filters', 'logic-engine'],
    'screens/budgets/requests': ['properties', 'approvals'],
    'screens/booking/reservations': ['filters', 'calendar', 'data-table'],
    'screens/workspace': [
      'data-table',
      'global-search',
      'notification-center',
      'properties',
    ],
    'screens/email-marketing': ['metrics', 'data-table'],
    'screens/email-marketing/letters': ['editor'],
    'screens/client-portal': [
      'approvals',
      'editor',
      'file-manager',
      'metrics',
      'timeline',
    ],
    'screens/client-portal/artwork': [],
    'screens/clinic': ['calendar', 'metrics', 'timeline'],
    'screens/clinic/schedule': ['calendar'],
    'screens/clinic/records': ['data-table', 'filters'],
    'screens/clinic/visits': ['calendar', 'entity-picker'],
    'screens/booking/rooms': ['calendar'],
    'screens/booking': ['calendar', 'metrics'],
    'screens/analytics/layout': ['custom-dashboard'],
    'screens/analytics': [
      'filters',
      'metrics',
      'custom-dashboard',
      'integration-center',
      'importer',
      'data-table',
    ],
    'screens/studio/campaign': [],
    'screens/studio': [
      'filters',
      'data-table',
      'entity-picker',
      'agentic',
      'calendar',
      'document-builder',
      'file-manager',
      'properties',
    ],
    'screens/support/conversations': ['editor', 'inbox', 'filters'],
    'screens/support': [
      'data-table',
      'editor',
      'entity-picker',
      'inbox',
      'properties',
    ],
    'screens/intake/response': ['form-review', 'logic-engine'],
    'screens/intake': [
      'filters',
      'forms',
      'form-review',
      'workflow-builder',
      'logic-engine',
      'data-table',
      'metrics',
    ],
    'screens/account/history': ['editor'],
    'screens/account': [
      'filters',
      'metrics',
      'editor',
      'file-manager',
      'properties',
      'timeline',
    ],
    'screens/budgets/summary': [],
    'screens/budgets': ['money-input', 'approvals', 'data-table', 'filters'],
    'screens/pipeline/deals': [],
    'screens/pipeline': [
      'calendar',
      'metrics',
      'data-table',
      'filters',
      'kanban',
      'properties',
    ],
    'agentic/index': ['agentic'],
    'agentic/itinerary-data': ['agentic'],
    'agentic/itinerary': ['agentic'],
    'agentic/plan': ['agentic'],
    'agentic/question': ['agentic'],
    'agentic/queue': ['agentic'],
    'agentic/tasks': ['agentic'],
    'agentic/evidence': ['agentic'],
    'agentic/revisions': ['agentic'],
    'agentic/run-controls': ['agentic'],
    'agentic/backlog': ['agentic'],
    'agentic/runs': ['agentic'],
    'agentic/projects': [],
    'agentic/operations': ['agentic'],
    'agentic/operations-state': ['agentic'],
    'agentic/research': ['agentic'],
    'agentic/research-data': ['agentic'],
    'agentic/compose': ['agentic'],
    'agentic/tools': ['agentic'],
    'agentic/history': ['agentic'],
    'agentic/prompt': ['agentic'],
    'agentic/navigation': ['agentic'],
    'agentic/summary': ['agentic'],
    'agentic/thread': ['agentic'],
    'agentic/sandbox': ['agentic'],
    'agentic/minimal': ['agentic'],
    'form-studio/layout': ['form-studio'],
    'form-review/decisions': ['form-review', 'filters'],
    'custom-dashboard/sources': ['custom-dashboard'],
    'file-manager/intake': ['file-manager'],
    'entity-picker/dispatch': [
      'data-table',
      'entity-picker',
      'filters',
      'kanban',
    ],
    'file-manager/index': ['file-manager'],
    'file-manager/portal': ['file-manager'],
    'logic-engine/support': ['logic-engine', 'filters'],
    'logic-engine/expenses': ['logic-engine', 'filters'],
    'logic-engine/renewals': ['logic-engine', 'filters'],
    'logic-engine/index': ['logic-engine', 'filters'],
    'integration-center/enterprise': ['integration-center'],
    'integration-center/accounts': ['integration-center'],
    'integration-center/index': ['integration-center'],
    'document-builder/commercial': ['document-builder'],
    'document-builder/notice': ['document-builder'],
    'document-builder/index': ['document-builder'],
    'global-search/index': ['global-search'],
    'global-search/support': ['global-search'],
    'approvals/index': ['approvals', 'properties'],
    'approvals/access': ['approvals', 'properties'],
    'custom-dashboard/index': ['custom-dashboard'],
    'custom-dashboard/support': ['custom-dashboard'],
    'calendar/visits': ['calendar'],
    'editor/evidence': ['editor'],
    'forms/poll': ['forms'],
    'inbox/shipping': ['inbox'],
    'importer/roster': ['importer'],
    'metrics/dispatch': ['metrics'],
    'money-input/statement': ['money-input'],
    'notification-center/claims': ['notification-center'],
    'properties/expense': ['properties'],
    'timeline/claim': ['timeline'],
    'workflow-builder/refunds': ['workflow-builder'],
  };

  const ui = new Set(components.flatMap((entry) => entry.uiExports));

  for (const [path, required] of Object.entries(examples)) {
    const source = 'previews/' + path;

    const target = existsSync(source + '.tsx')
      ? source + '.tsx'
      : source + '.ts';

    const file = { target, content: readFileSync(target, 'utf8') };
    const used = new Set();

    for (const { value } of imports(file)) {
      if (value === 'react' || value === 'lucide-react') continue;

      if (
        path.startsWith('screens/') &&
        (value === '../workspace' ||
          value === '../record-views' ||
          value === '../demo-completion') &&
        path.split('/').length === 3
      )
        continue;

      if (path.startsWith('screens/') && value.startsWith('./')) {
        const folder = path.slice(0, path.lastIndexOf('/'));
        const module = folder + '/' + value.slice(2);

        assert.ok(
          ([
            'screens/workspace',
            'screens/empty-state',
            'screens/demo-completion',
            'screens/record-views',
            'screens/decision-rules',
          ].includes(module) ||
            module.startsWith(path + '/') ||
            (folder.startsWith('screens/') && /^\.\/[a-z-]+$/.test(value))) &&
            Object.hasOwn(examples, module),
          target + ' imports ' + value,
        );

        continue;
      }
      // The agent examples compose local views. Check every module in that
      // example against the same public-import rules as a single-file preview.
      if (path.startsWith('agentic/') && value.startsWith('./')) {
        assert.ok(
          Object.hasOwn(examples, 'agentic/' + value.slice(2)),
          target + ' imports ' + value,
        );

        continue;
      }

      const error = target + ' imports ' + value;
      assert.match(value, /^@kit\/[a-z-]+(?:\/[a-z-]+)?$/, error);
      const [, id, subpath] = value.split('/');

      if (id === 'ui') {
        assert.ok(ui.has(subpath), error);
        continue;
      }

      const pkg = json('components/' + id + '/package.json');

      assert.ok(
        Object.hasOwn(pkg.exports, subpath ? './' + subpath : '.'),
        error,
      );

      used.add(id);
    }

    for (const id of required)
      assert.ok(used.has(id), target + ' must exercise @kit/' + id);
  }
});

await test('the HTTP example keeps server code on the public model entry point', () => {
  const expected = {
    'api.ts': ['@kit/agentic/model'],
    'transport.ts': ['@kit/agentic/model'],
    'main.tsx': [
      '@kit/agentic',
      '@kit/agentic/model',
      '@kit/ui/button',
      '@kit/ui/textarea',
    ],
  };

  for (const [name, modules] of Object.entries(expected)) {
    const target = 'examples/agentic-stream/' + name;
    const specs = imports({ target, content: readFileSync(target, 'utf8') });

    const entries = specs
      .map(({ value }) => value)
      .filter((value) => value.startsWith('@kit/'));

    assert.deepEqual(new Set(entries), new Set(modules), target);
    assert.ok(!specs.some(({ value }) => value.startsWith('../')), target);
  }
});

await test('only rewrite module specifiers, including type imports and re-exports', () => {
  const code = `const label = "Pay € 🌏";
// import '@kit/money-input'
import { MoneyInput } from '@kit/money-input';
export { moneyFormat, validateAmount } from "@kit/money-input/model";
const sample = '@kit/money-input';
type T = import('@kit/money-input/model').MoneyLimits;
const lazy = import("@kit/money-input");`;

  const result = embedMoneyImports({ target: 'src/demo.ts', content: code });

  assert.equal(
    result,
    code
      .replaceAll("from '@kit/", "from './")
      .replaceAll('from "@kit/', 'from "./')
      .replaceAll("import('@kit/", "import('./")
      .replaceAll('import("@kit/', 'import("./'),
  );
});

await test('registry checks shipped files, runtime dependencies, UI and sibling requirements', () => {
  const check = (content) =>
    verifyRegistryImports({
      name: 'example',
      registryDependencies: ['editor'],
      meta: { workspacePackage: { uiExports: ['button'] } },
      files: [
        {
          target: 'packages/example/package.json',
          content: JSON.stringify({
            exports: { '.': './src/index.ts' },
            dependencies: {
              '@kit/editor': 'workspace:*',
              '@kit/ui': 'workspace:*',
              '@kit/filters': 'workspace:*',
            },
          }),
        },
        { target: 'packages/example/src/index.ts', content },
        {
          target: 'packages/example/src/view.tsx',
          content: "import '@kit/ui/button';",
        },
      ],
    });

  check("export * from './view'; import '@kit/editor/model';");

  for (const id of [
    './gone',
    '@kit/ui/table',
    '@kit/filters',
    '@kit/editor/private',
    'undeclared',
  ])
    assert.throws(() => check("export * from '" + id + "';"), /unresolved/);
});

await test('Properties must reach embedded files from a public export', () => {
  const file = (name, content) => ({
    target: 'packages/properties/' + name,
    content,
  });

  const item = {
    name: 'properties',
    registryDependencies: [],
    meta: { workspacePackage: { uiExports: [] } },
    files: [
      file(
        'package.json',
        JSON.stringify({
          exports: { '.': './src/index.ts' },
          dependencies: {},
        }),
      ),
      file('src/index.ts', 'export {};'),
      file('src/money-input/index.ts', "export * from './model';"),
      file('src/money-input/model.ts', "export * from './index';"),
    ],
  };

  assert.throws(() => verifyRegistryImports(item), /Unused embedded/);
  item.files[1].content = "export * from '@kit/money-input';";
  assert.throws(() => verifyRegistryImports(item), /unresolved/);
  item.files[1].content = embedMoneyImports(item.files[1]);
  verifyRegistryImports(item);
});

await test('shadcn items ship only local source and resolvable dependencies', () => {
  const target = 'examples/shadcn/App.tsx.template';

  const example = imports({
    target: 'App.tsx',
    content: readFileSync(target, 'utf8'),
  });

  assert.deepEqual(
    example.map(({ value }) => value).sort((a, b) => a.localeCompare(b)),
    [
      ...['money-input', 'kanban', 'data-table'].map(
        (id) => '@/components/' + id,
      ),
      'react',
    ].sort((a, b) => a.localeCompare(b)),
  );

  for (const { id: name, source: root } of components) {
    const pkg = json(root + '/package.json');

    const siblings = Object.keys(pkg.dependencies)
      .filter((key) => key.startsWith('@kit/') && key !== '@kit/ui')
      .map((key) => key.slice(5));

    const files = [
      'package.json',
      'README.md',
      ...readdirSync(root + '/src').map((path) => 'src/' + path),
    ].map((path) => ({
      target: 'packages/' + name + '/' + path,
      content: readFileSync(root + '/' + path, 'utf8'),
    }));

    const item = standaloneItem({
      name,
      files,
      registryDependencies: siblings,
    });

    const required = new Set(siblings.map((id) => '@makerkit/' + id));

    for (const file of files.slice(2)) {
      for (const { value } of imports(file))
        if (value.startsWith('@kit/ui/')) required.add(value.slice(8));
    }

    assert.deepEqual(item.meta, { version: pkg.version });
    assert.deepEqual(new Set(item.registryDependencies), required);

    for (const [dep, version] of Object.entries(pkg.dependencies)) {
      if (dep.startsWith('@kit/')) continue;
      const installed = item.dependencies.find((d) => d.startsWith(dep + '@'));
      assert.ok(installed, dep);

      if (version === 'catalog:') assert.match(installed, /@\d+\.\d+\.\d+$/);
      else assert.equal(installed, dep + '@' + version);
    }

    assert.equal(item.files.length, files.length - 2);

    for (const file of item.files) {
      assert.ok(file.target.startsWith('@components/' + name + '/'));
      assert.match(file.target, /\.tsx?$/);

      // Vite's React TypeScript template enables erasableSyntaxOnly.
      new Visitor({
        TSParameterProperty() {
          assert.fail(
            file.target +
              ': use explicit fields instead of parameter properties',
          );
        },
      }).visit(parseSync(file.target, file.content).program);

      for (const { value } of imports(file))
        assert.ok(!value.startsWith('@kit/'), value);
    }
  }
});

await test('Void removes only the client boundary and retains reference comments', () => {
  const header = '/// <reference types="./styles" />\n';
  const body = "export function f() { 'use client'; }";
  const source = header + "'use client';\n" + body;

  for (const variant of ['void-cloudflare', 'internal-tools']) {
    assert.equal(kitSource(variant, 'canvas.tsx', source), header + body);
    assert.equal(kitSource(variant, 'README.md', source), source);
  }

  assert.equal(kitSource('next-supabase', 'canvas.tsx', source), source);
});

await test('Void lazy routes include transitive UI and grid entry points', () => {
  for (const kit of ['void-cloudflare', 'internal-tools']) {
    const entries = components.flatMap((entry) => optimizerEntries(kit, entry));

    for (const dependency of [
      '@kit/inbox > @kit/ui > @shadcn/react/message-scroller',
      '@kit/custom-dashboard > react-grid-layout',
      '@kit/custom-dashboard > react-grid-layout/core',
    ])
      assert.ok(entries.includes(dependency), dependency);
  }
});

await test('Void formats installed imports while preserving workspace package names', async () => {
  const content = [
    "'use client';",
    '',
    "import { DataTable, type Pagination, type ColumnDef } from '@kit/data-table';",
    "import { Button } from '@kit/ui/button';",
  ].join('\n');

  const source = {
    files: [{ target: 'packages/approvals/src/queue.tsx', content }],
  };

  for (const variant of ['void-cloudflare', 'internal-tools']) {
    const item = await kitItem(variant, source);

    assert.equal(
      item.files[0].content,
      [
        "import { Button } from '@kit/ui/button';",
        'import {',
        '  DataTable,',
        '  type Pagination,',
        '  type ColumnDef,',
        "} from '@kit/data-table';",
        '',
      ].join('\n'),
    );
  }

  assert.equal(
    (await kitItem('next-supabase', source)).files[0].content,
    content,
  );
});
