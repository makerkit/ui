export type Plugin = { id: string; packageName: string };

export function pluginIds(instructions: string, plugins: Plugin[]) {
  const packages = new Set(instructions.match(/@kit\/[a-z-]+/g));
  return plugins
    .filter(({ packageName }) => packages.has(packageName))
    .map(({ id }) => id);
}
