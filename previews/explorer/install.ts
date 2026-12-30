export type Plugin = { id: string; packageName: string };

export function pluginIds(instructions: string, plugins: Plugin[]) {
  const packages = new Set(instructions.match(/@kit\/[a-z-]+/g));

  return plugins
    .filter(({ packageName }) => packages.has(packageName))
    .map(({ id }) => id);
}

export function kitImports(source: string, plugins: Plugin[]) {
  const names = new Set(plugins.map(({ packageName }) => packageName));

  return source.replace(/@kit\/[a-z0-9-]+/g, (name) =>
    names.has(name) ? name.replace('@kit/', '@kit/ui/plugins/') : name,
  );
}
