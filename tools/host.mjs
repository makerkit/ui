import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

import { components, selected, optimizerEntries } from './component.mjs';
import { mountExplorer } from './explorer.mjs';
import { kitSource } from './kit-source.mjs';
import { snapshot, run, write, json, root } from './shared.mjs';
export function previewRoot(cwd, name) {
  return (
    cwd +
    '/apps/web' +
    (name.startsWith('tanstack-') ? '/src' : '') +
    '/components'
  );
}

export function generateStart(cwd, name) {
  if (!name.startsWith('tanstack-')) return;

  if (name === 'tanstack-prisma')
    run(cwd, 'pnpm', ['--filter', '@kit/database', 'prisma:generate']);

  run(cwd + '/apps/web', 'pnpm', ['generate-routes']);
}

// Each partial preview declares its own dependencies. Watch precisely the
// same files that were copied when the host was mounted.
function previewFiles(entry, list, cwd) {
  if (
    entry.id === 'inbox' &&
    ![
      'editor',
      'timeline',
      'properties',
      'entity-picker',
      'filters',
      'data-table',
    ].every((id) => list.some((e) => e.id === id))
  )
    return { 'minimal.tsx': 'index.tsx' };

  if (
    entry.id === 'workflow-builder' &&
    (!cwd.endsWith('/next-supabase') ||
      ![
        'filters',
        'calendar',
        'properties',
        'kanban',
        'entity-picker',
        'data-table',
        'metrics',
        'timeline',
        'editor',
        'notification-center',
        'importer',
      ].every((id) => list.some((e) => e.id === id)))
  )
    return { 'minimal.tsx': 'index.tsx' };

  if (
    entry.id === 'notification-center' &&
    (!cwd.endsWith('/next-supabase') ||
      ![
        'timeline',
        'editor',
        'properties',
        'importer',
        'data-table',
        'calendar',
      ].every((id) => list.some((e) => e.id === id)))
  )
    return { 'minimal.tsx': 'index.tsx' };

  if (
    entry.id === 'metrics' &&
    (!cwd.endsWith('/next-supabase') ||
      ![
        'calendar',
        'filters',
        'kanban',
        'data-table',
        'entity-picker',
        'properties',
        'importer',
        'timeline',
        'money-input',
      ].every((id) => list.some((e) => e.id === id)))
  )
    return { 'minimal.tsx': 'index.tsx' };

  if (
    entry.id === 'calendar' &&
    (!cwd.endsWith('/next-supabase') ||
      ![
        'data-table',
        'filters',
        'kanban',
        'entity-picker',
        'properties',
        'timeline',
        'editor',
      ].every((id) => list.some((e) => e.id === id)))
  )
    return { 'minimal.tsx': 'index.tsx' };

  if (
    entry.id === 'importer' &&
    ![
      'data-table',
      'filters',
      'money-input',
      'properties',
      'entity-picker',
    ].every((id) => list.some((e) => e.id === id))
  )
    return { 'minimal.tsx': 'index.tsx' };

  if (entry.id === 'timeline') {
    const has = (id) => list.some((e) => e.id === id);

    if (
      !['kanban', 'editor', 'properties', 'entity-picker', 'filters'].every(has)
    )
      return { 'minimal.tsx': 'index.tsx' };

    const exports = json(cwd + '/packages/ui/package.json').exports;

    const enhanced = ['marker', 'message', 'bubble', 'attachment'].every(
      (key) => exports['./' + key],
    );

    const shared = [
      'index',
      'workspace',
      'stories',
      'discussion',
      'legacy',
      'dashboard',
      ...(fs.existsSync(entry.preview + '/claim.tsx') ? ['claim'] : []),
    ].map((file) => file + '.tsx');

    return {
      ...Object.fromEntries(shared.map((file) => [file, file])),
      'records.ts': 'records.ts',
      [enhanced ? 'enhanced.tsx.template' : 'host.tsx']: 'host.tsx',
      [has('data-table') ? 'pipeline.tsx' : 'board.tsx']: 'pipeline.tsx',
    };
  }

  if (list.length === 1 && entry.standalone)
    return { [entry.standalone]: 'index.tsx' };

  if (entry.withoutTable && !list.some((e) => e.id === 'data-table')) {
    return Object.fromEntries(
      entry.withoutTable.map((file) => [
        file,
        file === 'start.tsx' ? 'index.tsx' : file,
      ]),
    );
  }
}
export function mount(cwd, name, list = selected(undefined, name)) {
  const web = cwd + '/apps/web';

  if (
    list.some((e) => e.id === 'filters') &&
    list.some((e) => e.id === 'data-table')
  ) {
    const body = `try {return Response.json(directory(url))}catch{return Response.json({error:"Invalid directory request"},{status:400})}`;

    if (name.startsWith('next'))
      write(
        web + '/app/api/filter-demo/route.ts',
        `import {directory} from "../../../components/filters-preview/service"
export function GET(request:Request){ const url=request.url; ${body} }`,
      );
    else
      write(
        web + '/routes/api/filter-demo.ts',
        `import {defineHandler} from "void"
import {directory} from "../../components/filters-preview/service"
export const GET=defineHandler(c=>{const url=c.req.url; ${body} })`,
      );
  }

  for (const entry of list) {
    const dest = previewRoot(cwd, name) + '/' + entry.id + '-preview';
    const files = previewFiles(entry, list, cwd);

    if (!files && entry.previewHandler) {
      const { path, module, handler } = entry.previewHandler;
      const source = 'components/' + entry.id + '-preview/' + module;

      if (name.startsWith('next'))
        write(
          web + '/app/api/' + path + '/route.ts',
          `export {${handler} as GET,${handler} as POST} from "../../../${source}"`,
        );
      else if (name.startsWith('void'))
        write(
          web + '/routes/api/' + path + '.ts',
          `import {defineHandler} from "void"
import {${handler}} from "../../${source}"
export const GET=defineHandler(c=>${handler}(c.req.raw))
export const POST=defineHandler(c=>${handler}(c.req.raw))`,
        );
    }

    if (files) {
      for (const [from, to] of Object.entries(files))
        fs.cpSync(entry.preview + '/' + from, dest + '/' + to);
    } else fs.cpSync(entry.preview, dest, { recursive: true });

    if (name.startsWith('tanstack-')) {
      write(
        web + '/src/routes/' + entry.id + '.tsx',
        `import { createFileRoute } from '@tanstack/react-router';
import Playground from '../components/${entry.id}-preview';

export const Route = createFileRoute('/${entry.id}')({ component: Playground });
`,
      );
    } else {
      const prefix = name.startsWith('void') ? '../' : '../../../';

      const route = name.startsWith('void')
        ? '/pages/' + entry.id + '.tsx'
        : '/app/[locale]/' + entry.id + '/page.tsx';

      write(
        web + route,
        "export {default} from '" +
          prefix +
          'components/' +
          entry.id +
          "-preview'\n",
      );
    }
  }

  if (name.startsWith('tanstack-')) {
    if (
      !fs.existsSync(web + '/.env') &&
      fs.existsSync(web + '/.env.template')
    ) {
      const template = fs.readFileSync(web + '/.env.template', 'utf8');

      write(
        web + '/.env',
        template +
          '\nBETTER_AUTH_SECRET=' +
          randomBytes(32).toString('hex') +
          '\n',
      );
    }

    return;
  }

  if (name.startsWith('void') && !fs.existsSync(web + '/.env'))
    write(
      web + '/.env',
      'SITE_URL=http://localhost:5173\nPRODUCT_NAME=Studio\nBETTER_AUTH_SECRET=' +
        randomBytes(32).toString('hex') +
        '\n',
    );
}
export async function database(cwd, name, port) {
  if (name !== 'void-internal-tools') return () => {};
  const { choosePorts } = await import(cwd + '/tooling/dev-db/src/ports.mjs');
  const { database: dbPort } = await choosePorts({ root: cwd });

  write(
    cwd + '/apps/web/.env',
    `SITE_URL=http://localhost:${port}\nPRODUCT_NAME=Studio\nDATABASE_URL=postgresql://postgres:postgres@127.0.0.1:${dbPort}/postgres\n`,
  );

  const child = spawn(
    'node',
    ['tooling/dev-db/src/server.mjs', '--port=' + dbPort],
    {
      cwd,
      stdio: ['ignore', 'pipe', 'inherit'],
    },
  );

  const stop = () => {
    if (!child.killed) child.kill();
  };

  process.once('exit', stop);

  await new Promise((resolve, reject) => {
    child.stdout.on('data', (chunk) => {
      if (chunk.toString().includes('PGlite listening')) resolve();
    });

    child.once('exit', () =>
      reject(Error('PGlite failed to start on ' + dbPort)),
    );
  });

  run(cwd, 'pnpm', ['db:migrate']);
  return stop;
}
export function serve(
  cwd,
  name,
  port,
  webpack = process.argv.includes('--webpack'),
) {
  const next = name.startsWith('next');

  const child = spawn(
    'pnpm',
    [
      'exec',
      ...(next
        ? ['next', 'dev', '-H', 'localhost', ...(webpack ? ['--webpack'] : [])]
        : [
            name.startsWith('tanstack-') ? 'vite' : 'vp',
            'dev',
            '--host',
            '127.0.0.1',
            '--strictPort',
          ]),
      '--port',
      String(port),
    ],
    {
      cwd: cwd + '/apps/web',
      stdio: 'inherit',
      detached: true,
      env: {
        ...process.env,
        NEXT_TELEMETRY_DISABLED: '1',
        ...(name === 'next-supabase' &&
        process.argv[2] === 'dev' &&
        fs.existsSync(root + '/../stack/libraries/shared-inbox/src/testing.ts')
          ? { MAKERKIT_INBOX_DEMO: root + '/tools/inbox/demo.mjs' }
          : {}),
      },
    },
  );

  child.once('exit', (code) => {
    if (process.argv[2] === 'dev') process.exit(code ?? 1);
  });

  const stop = () => {
    if (child.exitCode === null && child.pid !== undefined)
      try {
        process.kill(-child.pid, 'SIGTERM');
      } catch {}
  };

  process.once('exit', stop);
  process.once('SIGTERM', () => process.exit());
  process.once('SIGINT', () => process.exit());
  return stop;
}
if (process.argv[1] === resolve(import.meta.filename)) {
  const name = process.argv.includes('--host')
    ? process.argv[process.argv.indexOf('--host') + 1]
    : 'next-supabase';

  if (!name?.match(/^(next-|void-|tanstack-)/))
    throw Error(
      'Pass a supported kit with --host, for example tanstack-supabase',
    );

  const ids = process.argv.flatMap((arg, i) => {
    if (arg !== '--component') return [];
    const id = process.argv[i + 1];

    if (!id || id.startsWith('-'))
      throw Error('Pass a component ID after --component');

    return [id];
  });

  const requested = new Set(ids.map((id) => selected(id, name)[0].id));

  const list = selected(undefined, name).filter(
    (entry) => !requested.size || requested.has(entry.id),
  );

  const folder = requested.size ? [name, ...requested].join('-') : name;
  const cwd = snapshot(name, process.env.HOST_FOLDER ?? folder);
  const web = cwd + '/apps/web/package.json';
  const app = json(web);
  /** @type {Array<[string,string,(Record<string,string>|undefined)?]>} */
  const watch = [];
  // Mount only requested demos, but resolve all their source dependencies.
  // Raw Properties imports Money Input even when the registry embeds it.
  const packages = [...list];

  for (const entry of packages) {
    const dependencies =
      entry.id === 'properties'
        ? ['money-input']
        : (entry.registryDependencies ?? []);

    for (const dependency of dependencies) {
      const [pkg] = selected(dependency, name);
      if (!packages.includes(pkg)) packages.push(pkg);
    }
  }

  for (const entry of packages) {
    const entries = optimizerEntries(
      name === 'void-internal-tools' ? 'internal-tools' : name,
      entry,
    );

    if (name.startsWith('void'))
      run(cwd, 'node', [root + '/tools/void.cjs', entry.id, ...entries]);

    const pkg = cwd + '/' + entry.destination;

    for (const file of fs.readdirSync(entry.source + '/src')) {
      const content = fs.readFileSync(entry.source + '/src/' + file, 'utf8');
      write(pkg + '/src/' + file, kitSource(name, file, content));
    }

    fs.copyFileSync(entry.source + '/package.json', pkg + '/package.json');
    watch.push([entry.source + '/src', pkg + '/src']);

    if (
      list.includes(entry) ||
      list.some((demo) => demo.registryDependencies?.includes(entry.id))
    )
      app.dependencies[entry.packageName] = 'workspace:*';

    if (!list.includes(entry)) continue;

    watch.push([
      entry.preview,
      previewRoot(cwd, name) + '/' + entry.id + '-preview',
      previewFiles(entry, list, cwd),
    ]);
  }

  mount(cwd, name, list);
  write(web, app);

  const sharedForms =
    process.argv[2] === 'dev' &&
    name === 'next-supabase' &&
    !requested.size &&
    fs.existsSync(cwd + '/apps/web/node_modules/next') &&
    fs.existsSync(
      root + '/../stack/libraries/forms/packages/client/dist/index.mjs',
    );

  if (sharedForms || process.argv.includes('--reuse-deps')) {
    if (
      (process.argv[2] === 'dev' || process.argv.includes('--explorer')) &&
      name === 'next-supabase'
    ) {
      const { linkForms } = await import('./forms-dev.mjs');
      linkForms(cwd, packages);
    }

    for (const entry of packages) createRequire(web).resolve(entry.packageName);
  } else {
    run(cwd, 'pnpm', ['install', '--no-frozen-lockfile', '--prefer-offline']);
  }

  if (process.argv[2] === 'dev' || process.argv.includes('--explorer')) {
    watch.push(mountExplorer(cwd, name, list, previewRoot(cwd, name)));
  }

  generateStart(cwd, name);
  const require = createRequire(web);

  const paths = Object.fromEntries(
    components
      .filter((c) => c.id !== 'inbox' || c.kits[name])
      .flatMap((c) => c.uiExports)
      .concat(['sheet', ...(name === 'next-supabase' ? ['sonner'] : [])])
      .map((key) => ['@kit/ui/' + key, [require.resolve('@kit/ui/' + key)]]),
  );
  // Compile the DayPicker wrapper and Avatar's route utilities with their host's
  // optional-property settings. Check the public props in the strict workspace.
  const ui = cwd + '/packages/ui';
  const isolated = ['@kit/ui/calendar', '@kit/ui/avatar', '@kit/ui/chart'];
  if (paths['@kit/ui/sonner']) isolated.push('@kit/ui/sonner');
  paths.recharts = [ui + '/node_modules/recharts'];
  const output = ui + '/node_modules/.cache/filter-types';

  write(output + '/tsconfig.json', {
    extends: ui + '/tsconfig.json',
    include: isolated.map((key) => paths[key][0]),
    exclude: [],
    compilerOptions: {
      noEmit: false,
      declaration: true,
      emitDeclarationOnly: true,
      rootDir: ui + '/src',
      outDir: output,
      tsBuildInfoFile: output + '/info.tsbuildinfo',
    },
  });

  run(root, 'pnpm', ['exec', 'tsc', '-p', output + '/tsconfig.json']);

  for (const key of isolated)
    paths[key] = [
      paths[key][0].replace(ui + '/src', output).replace(/\.tsx?$/, '.d.ts'),
    ];

  write('tsconfig.host.json', {
    compilerOptions: {
      paths: {
        ...paths,
        ...Object.fromEntries(
          components.flatMap((c) => [
            [c.packageName, ['./' + c.source + '/src/index.ts']],
            ...(c.subpaths ?? []).map((key) => [
              c.packageName + '/' + key,
              ['./' + c.source + '/src/' + key + '.ts'],
            ]),
          ]),
        ),
      },
    },
  });

  if (process.argv[2] === 'dev' || process.argv.includes('--watch-existing')) {
    for (const [dir, dest, files] of watch) {
      fs.watch(dir, { recursive: true }, (_, file) => {
        if (!file || !/\.tsx?(?:\.template)?$/.test(file)) return;
        if (files && !Object.hasOwn(files, file)) return;
        const from = dir + '/' + file;
        const to = dest + '/' + (files?.[file] ?? file);

        if (fs.existsSync(from))
          write(to, kitSource(name, to, fs.readFileSync(from, 'utf8')));
        else fs.rmSync(to, { force: true });
      });
    }

    if (!process.argv.includes('--watch-existing')) {
      const port = process.env.PORT ?? (name.startsWith('next') ? 3100 : 5173);
      await database(cwd, name, port);
      serve(cwd, name, port, sharedForms || process.argv.includes('--webpack'));
    }
  }
}
