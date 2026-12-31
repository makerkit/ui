import { version as lucide } from 'lucide-react/package.json';
import { version as recharts } from 'recharts/package.json';

import { components } from '../../tools/component.mjs';

type Manifest = {
  name: string;
  dependencies: Record<string, string>;
  exports: Record<string, string>;
};

const manifests = import.meta.glob<Manifest>(
  '../../components/*/package.json',
  {
    eager: true,
    import: 'default',
  },
);

const versions: Record<string, string> = { 'lucide-react': lucide, recharts };

const kits: Record<string, string> = {
  'next-supabase': 'Next.js Supabase',
  'next-prisma': 'Next.js Prisma',
  'next-drizzle': 'Next.js Drizzle',
  'tanstack-supabase': 'TanStack Supabase',
  'tanstack-prisma': 'TanStack Prisma',
  'tanstack-drizzle': 'TanStack Drizzle',
  'void-cloudflare': 'Void Cloudflare',
  'internal-tools': 'Internal Tools',
};

// The Properties registry bundle includes Money Input. Raw sources still import
// the sibling workspace package. Inbox references Editor in both distributions.
export function installation(id: string) {
  const family = components.find((entry) => entry.id === id)!;
  const controls = new Set<string>();
  const packages = new Set<string>();
  const runtime = new Set<string>();

  const paths: Record<string, string[]> = {
    '@kit/ui/*': ['./src/components/ui/*'],
  };

  function include(name: string) {
    if (packages.has(name)) return;
    const component = components.find((entry) => entry.packageName === name);
    if (!component) throw new Error('Unknown UI package ' + name);
    const pkg = manifests['../../' + component.source + '/package.json']!;
    packages.add(name);
    for (const control of component.uiExports) controls.add(control);

    for (const [key, file] of Object.entries(pkg.exports)) {
      paths[pkg.name + key.slice(1)] = [
        './src/vendor/' + component.id + '/' + file.slice('./src/'.length),
      ];
    }

    for (const [dependency, range] of Object.entries(pkg.dependencies)) {
      if (dependency === '@kit/ui') continue;

      if (range === 'workspace:*') {
        include(dependency);
      } else {
        const version = range === 'catalog:' ? versions[dependency] : range;

        if (!version)
          throw new Error('Missing catalog version for ' + dependency);

        runtime.add(dependency + '@' + version);
      }
    }
  }

  include(family.packageName);

  const plugins = new Set<string>();

  function addPlugin(plugin: string) {
    if (plugins.has(plugin)) return;
    const entry = components.find((item) => item.id === plugin);
    if (!entry) throw new Error('Unknown plugin ' + plugin);
    for (const dependency of entry.registryDependencies) addPlugin(dependency);
    plugins.add(plugin);
  }

  addPlugin(id);

  return {
    plugins: [...plugins].join(' '),
    targets: Object.entries(family.kits).flatMap(([kit, majors]) =>
      majors.map((major: number) => kits[kit] + ' v' + major),
    ),
    sources: Array.from(packages, (pkg) => pkg.slice('@kit/'.length)),
    controls: [...controls].sort(),
    runtime: [...runtime],
    paths,
  };
}

export const registrySetup =
  'npx shadcn@4.24.1 registry add "@makerkit=https://ui.makerkit.dev/r/{name}.json"';

export function shadcnCommand(ids: readonly string[]) {
  return (
    'npx shadcn@4.24.1 add ' + ids.map((id) => '@makerkit/' + id).join(' ')
  );
}

const imports: Record<string, string> = {
  calendar: 'Calendar',
  'data-table': 'DataTable',
  editor: 'RichTextEditor',
  'entity-picker': 'EntityPicker, entityOption',
  filters: 'FilterBuilder',
  importer: 'ImportWizard',
  inbox: 'Inbox',
  kanban: 'KanbanBoard',
  'file-manager': 'FileManager',
  'logic-engine': 'LogicEngine',
  'integration-center': 'IntegrationCenter',
  'document-builder': 'DocumentBuilder',
  'global-search': 'GlobalSearch',
  agentic:
    'AgentComposer, AgentTranscript, ToolCall, Approval, FileDiff, CommandOutput',
  approvals: 'ApprovalQueue, ApprovalReview',
  'custom-dashboard': 'CustomDashboard',
  metrics: 'MetricCard',
  'money-input': 'MoneyInput',
  'notification-center': 'NotificationCenter',
  properties: 'PropertyList',
  timeline: 'ActivityTimeline',
  'workflow-builder': 'WorkflowBuilder',
  forms: 'FormRenderer',
  'form-studio': 'FormBuilder',
  'form-review': 'SubmissionViewer',
};

export function shadcnImport(id: string) {
  if (!imports[id]) throw new Error('Missing import example for ' + id);
  return `import { ${imports[id]} } from '@/components/${id}';`;
}
