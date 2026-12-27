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
  return {
    plugins: id === 'inbox' ? 'editor inbox' : id,
    targets: Object.entries(family.kits).flatMap(([kit, majors]) =>
      majors.map((major: number) => kits[kit] + ' v' + major),
    ),
    sources: Array.from(packages, (pkg) => pkg.slice('@kit/'.length)),
    controls: [...controls].sort(),
    runtime: [...runtime],
    paths,
  };
}
