import { kitImports, pluginIds, type Plugin } from './install';

export type Target = 'kit' | 'react';

function installation(instructions: string, plugins: Plugin[], target: Target) {
  const ids = pluginIds(instructions, plugins);
  if (!ids.length) return '';

  if (target === 'react') {
    const guides = ids.map(
      (id) => 'https://ui.makerkit.dev/docs/' + id + '#without-makerkit',
    );

    return `Start from my existing React app. Check for React 19, TypeScript and Tailwind CSS 4. Reuse my authentication, permissions, API and database. Do not use the MakerKit CLI or install @kit packages from npm.

Locate my MakerKit UI source checkout. If it is missing, ask me for it before editing. Follow each guide’s “Without a starter kit” instructions to copy the source and its dependencies, adapt the UI controls and map the @kit imports to local code.

${guides.join('\n')}`;
  }

  return `Check packages/ui/package.json for @kit/ui/plugins exports and check for older standalone installs. Keep their original imports. Remove already installed plugin IDs from the command below. If any are missing, run the remaining IDs together from the MakerKit project root before editing files. Skip the command if all are installed.

npx @makerkit/cli plugins add ${ids.join(' ')}

Verify each @kit import resolves. If a plugin is unavailable or the CLI requires a clean working tree or authentication, report the blocker. Do not discard changes or bypass CLI checks.`;
}

export function integrationPrompt(
  name: string,
  instructions: string,
  plugins: Plugin[],
  target: Target,
) {
  return `Implement the MakerKit UI “${name}” example in my app. Inspect the repository instructions, routes, data model and existing UI first. Adapt the example to the closest existing screen and its real records. If the target is ambiguous, ask which screen and record type to use.

${installation(instructions, plugins, target)}

${target === 'kit' ? kitImports(instructions, plugins) : instructions}

Read the component README files and TypeScript exports. Use their public APIs, the app’s theme and existing data access patterns. Keep demo records and simulated APIs out of production.

Preserve permissions and tenant boundaries. Validate queries and mutations on the server. Handle loading, empty and error states. Verify keyboard access and mobile layout, run the relevant tests and typecheck, then summarize changes and any remaining setup.`;
}
