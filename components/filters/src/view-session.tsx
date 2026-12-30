import { useRef, useState } from 'react';

import type { SavedViewsProps } from './saved';
import { english } from './state';
import {
  modified,
  validateViewWrite,
  ViewError,
  type Definition,
  type SavedView,
  type Write,
} from './views';

export function useViewSession<P>(props: SavedViewsProps<P>) {
  const {
    views,
    activeId,
    query,
    presentation,
    onSelect,
    onWrite,
    canCreate = false,
    canShare = false,
    limit = 50,
    label,
    validateView,
    renderIcon,
    tabIds,
    renderViewLabel,
    renderViewActions,

    searchDelay,
    filters,

    filterTriggerContent,
    placeholder,
    translate: t = filters?.translate ?? english,
    searchAction,
  } = props;

  const controls = filters && { ...filters, translate: t };

  const active = views.find((v) => v.id === activeId);

  const dirty =
    active &&
    !active.unavailable &&
    modified(active.definition, query, presentation);

  const [screen, set] = useState<Screen>();

  const [target, choose] = useState<SavedView<P>>();

  const [name, rename] = useState('');

  const [term, search] = useState('');

  const [busy, pending] = useState(false);

  const [error, fail] = useState('');

  const [includeSearch, include] = useState(false);

  const [includeLayout, layout] = useState(true);

  const [shared, share] = useState(false);

  const manager = useRef<HTMLButtonElement>(null);

  const create = canCreate && !!onWrite;

  const live =
    target &&
    views.find(
      (view) => view.id === target.id && view.revision === target.revision,
    );

  function available(action: Screen) {
    if (action === 'manage') {
      return true;
    }

    if (action === 'create') {
      return create && (!shared || canShare);
    }

    if (!live) {
      return false;
    }

    if (action === 'switch') {
      return !live.unavailable;
    }

    return !!onWrite && actions(live).includes(action);
  }

  function open(action: Screen, view?: SavedView<P>) {
    set(action);
    choose(view);
    search('');
    fail('');

    rename(
      action === 'duplicate'
        ? t('{name} copy').replace('{name}', () => view?.name ?? '')
        : (view?.name ?? ''),
    );

    include(view?.definition?.includeSearch ?? false);
    layout(action === 'create' || view?.definition?.presentation !== undefined);
    share(view?.visibility === 'team' && action !== 'duplicate');
  }

  function close() {
    set(undefined);
    requestAnimationFrame(() => manager.current?.focus());
  }

  function select(view: SavedView<P>) {
    if (view.unavailable) {
      return;
    }

    if (dirty) {
      open('switch', view);
      return;
    }

    expand(false);
    onSelect(view);

    if (screen) {
      close();
    }
  }

  async function submit() {
    if (busy || !screen || screen === 'manage' || !available(screen)) {
      return;
    }

    if (screen === 'switch') {
      if (live) {
        onSelect(live);
      }

      expand(false);
      close();
      return;
    }

    if (!onWrite) {
      return;
    }

    const current: Definition<P> = {
      version: 1,
      includeSearch,
      query: { ...query, search: includeSearch ? query.search : '' },
      ...(includeLayout && presentation !== undefined ? { presentation } : {}),
    };

    fail('');

    try {
      const request: Write<P> = {
        action: screen,
        ...(live ? { source: live } : {}),
        definition:
          screen === 'update' || screen === 'create'
            ? current
            : live!.definition,
        name: name.trim(),
        visibility: shared ? 'team' : 'personal',
      };

      if (naming) {
        const problem = (validateView ?? validateViewWrite)(
          request,
          views,
          limit,
        );

        if (problem) {
          return fail(validateView ? problem : t(problem) || problem);
        }
      }

      pending(true);
      await onWrite(request);
      expand(false);
      close();
    } catch (e) {
      fail(
        e instanceof ViewError
          ? e.message
          : t('Could not save. Your changes are still here.'),
      );
    } finally {
      pending(false);
    }
  }

  function visibleTabs() {
    if (tabIds) {
      const availableById = new Map(views.map((view) => [view.id, view]));
      return [...new Set(tabIds)].flatMap((id) => availableById.get(id) ?? []);
    }

    const items = views
      .filter((v) => v.pinned)
      .concat(views.filter((v) => !v.pinned))
      .slice(0, 4);

    if (active && !items.includes(active)) {
      items.splice(3, 1, active);
    }

    return items;
  }

  const tabs = visibleTabs();

  function viewLabel(
    view: SavedView<P>,
    placement: 'tab' | 'current' | 'manager',
  ) {
    const content = renderViewLabel?.(view, placement, view.name);

    if (content === null || content === false) {
      return <span className="sr-only">{view.name}</span>;
    }

    return content === undefined ? view.name : content;
  }

  function actions(view: SavedView<P>) {
    return view.actions
      .filter(
        (action) =>
          !view.unavailable || action === 'delete' || action === 'duplicate',
      )
      .filter(
        (action) => action !== 'update' || (view.id === activeId && dirty),
      );
  }

  const matches = views.filter((v) =>
    v.name.toLowerCase().includes(term.trim().toLowerCase()),
  );

  const [searching, expand] = useState(false);

  const editing =
    !!filters &&
    (searching || dirty || !!query.search || query.where.rules.length > 0);

  const bar = useRef<HTMLDivElement>(null);

  function startSearch() {
    expand(true);

    requestAnimationFrame(() =>
      bar.current
        ?.querySelector<HTMLInputElement>('input[type=search]')
        ?.focus(),
    );
  }

  const readOnly =
    active?.visibility === 'team' && !active.actions.includes('update');

  const tab = !editing && active ? tabs.indexOf(active) : -1;

  let hideName = '';

  if (tab >= 0) {
    hideName = tab < 2 ? '@xl:hidden' : '@3xl:hidden';
  }

  const naming =
    screen === 'create' || screen === 'duplicate' || screen === 'rename';

  const submitLabel =
    screen === 'switch' ? t('Discard changes') : screen && t(verbs[screen]);

  return {
    controls,
    active,
    dirty,
    screen,
    target,
    name,
    rename,
    search,
    busy,
    error,
    includeSearch,
    include,
    includeLayout,
    layout,
    shared,
    share,
    manager,
    create,
    available,
    open,
    close,
    select,
    submit,
    tabs,

    viewLabel,
    actions,
    matches,
    expand,
    editing,
    bar,
    startSearch,
    readOnly,
    hideName,
    naming,
    submitLabel,
    activeId,
    query,
    presentation,
    onSelect,
    onWrite,
    canShare,
    label,
    validateView,
    renderIcon,
    renderViewActions,

    searchDelay,
    filters,

    filterTriggerContent,
    placeholder,
    t,
    searchAction,
  };
}

export const sections = [
  ['personal', 'My views'],
  ['team', 'Shared with team'],
  ['system', 'Built-in views'],
] as const;

export const verbs = {
  create: 'Create view',
  update: 'Save changes',
  delete: 'Delete',
  duplicate: 'Duplicate',
  rename: 'Rename',
  share: 'Change visibility',
  default: 'Set as default',
  pin: 'Toggle favorite',
  earlier: 'Move earlier',
  later: 'Move later',
  manage: 'Manage views',
  switch: 'Discard changes?',
};

type Screen = keyof typeof verbs;
