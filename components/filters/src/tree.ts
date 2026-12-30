import type { Condition, Group } from './query';
export type Path = Array<number>;
export function at(root: Group, path: Path) {
  return path.reduce((parent, index) => {
    const child = parent.rules[index];

    if (!child || !('rules' in child)) {
      throw Error('Group no longer available');
    }

    return child;
  }, root);
}
export function groups(root: Group, path: Path = []): Array<Path> {
  return [
    path,
    ...root.rules.flatMap((r, i) =>
      'rules' in r ? groups(r, [...path, i]) : [],
    ),
  ];
}
export function remove(root: Group, path: Path) {
  const parent = at(root, path.slice(0, -1));
  parent.rules.splice(path.at(-1)!, 1);

  if (!parent.rules.length) {
    if (path.length > 1) {
      remove(root, path.slice(0, -1));
    } else {
      root.match = 'all';
    }
  }
}
export function put(root: Group, path: Path, condition: Condition) {
  at(root, path.slice(0, -1)).rules[path.at(-1)!] = condition;
}
