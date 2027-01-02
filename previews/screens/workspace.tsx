'use client';

import {
  Bell,
  FolderOpen,
  SearchX,
  Check,
  ChevronRight,
  ChevronsUpDown,
  PanelLeft,
  Settings,
  Users,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';

import { DataTable } from '@kit/data-table';
import { GlobalSearch, type SearchHit } from '@kit/global-search';
import { NotificationCenter, type Notice } from '@kit/notification-center';
import { EditableProperty, PropertyList } from '@kit/properties';
import { Button } from '@kit/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@kit/ui/popover';
import { Sheet, SheetContent, SheetTitle } from '@kit/ui/sheet';
import { Tooltip, TooltipContent, TooltipTrigger } from '@kit/ui/tooltip';

import {
  EmptyState,
  EmptyMedia,
  EmptyStateHeading,
  EmptyStateText,
  EmptyStateButton,
} from './empty-state';

export function ScreenEmpty({
  icon: Icon,
  title,
  description,
  action,
  children,
}: {
  icon: typeof Users;
  title: string;
  description?: string;
  action?: { label: string; onClick: () => void };
  children?: ReactNode;
}) {
  return (
    <EmptyState
      data-slot="screen-empty"
      className="text-foreground px-4 py-10 whitespace-normal [&>div]:min-w-0 [@media(max-height:680px)]:py-3"
    >
      <EmptyMedia variant="icon" aria-hidden>
        <Icon className="size-6" />
      </EmptyMedia>
      <EmptyStateHeading className="text-balance">{title}</EmptyStateHeading>
      {description && (
        <EmptyStateText className="max-w-sm text-pretty">
          {description}
        </EmptyStateText>
      )}
      {action && (
        <EmptyStateButton
          type="button"
          size="sm"
          className="h-auto max-w-full py-2 whitespace-normal"
          onClick={action.onClick}
        >
          {action.label}
        </EmptyStateButton>
      )}
      {children}
    </EmptyState>
  );
}

export function fileEmpty({
  query,
  clear,
}: {
  query: string;
  clear: () => void;
}) {
  if (!query.trim())
    return (
      <ScreenEmpty
        icon={FolderOpen}
        title="This folder is empty"
        description="Files shared in this folder will appear here."
      />
    );

  return (
    <ScreenEmpty
      icon={SearchX}
      title="No matching files"
      description="Try another file or folder name."
      action={{ label: 'Clear search', onClick: clear }}
    />
  );
}

export type WorkspaceOptions = {
  workspaces?:
    | Array<{ name: string; href: string; product?: string }>
    | undefined;
};
type Page = [label: string, icon: typeof Users, count?: number];

type Props = WorkspaceOptions & {
  name: string;
  logo: ReactNode;
  pages: Page[];
  page: string;
  go: (page: string) => void;
  notifications: Array<[page: string, title: string, body: string]>;
  records?: { label: string; items: SearchHit[]; open: (id: string) => void };
  children: ReactNode;
};

const members = [
  { id: '1', name: 'Alex Morgan', role: 'Owner', email: 'alex@example.com' },
  { id: '2', name: 'Sam Rivera', role: 'Admin', email: 'sam@example.com' },
  { id: '3', name: 'Maya Lin', role: 'Member', email: 'maya@example.com' },
];

const settings: Page[] = [
  ['Settings', Settings],
  ['Members', Users],
];

const slug = (name: string) => name.toLowerCase().replaceAll(' ', '-');

export function useSection(pages: Page[]) {
  const sections = [...pages, ...settings];
  const [hash, update] = useState('');

  const page =
    sections.find(([name]) => '#' + slug(name) === hash)?.[0] ?? pages[0]![0];

  useEffect(() => {
    function sync() {
      update(window.location.hash);
    }

    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  function go(name: string) {
    window.location.hash = slug(name);
    update(window.location.hash);
  }

  return { page, go, pages };
}

export function Workspace({
  name,
  logo,
  workspaces,
  pages,
  page,
  go,
  notifications,
  records,
  children,
}: Props) {
  const [mobile, show] = useState(false);
  const [desktop, setDesktop] = useState(false);
  const [collapsed, collapse] = useState(false);
  const rail = desktop && collapsed;
  const [workspace, rename] = useState(name);
  const [person, edit] = useState(members[0]!.name);
  const [switching, switchMenu] = useState(false);
  const [alerts, showAlerts] = useState(false);

  const [notices, setNotices] = useState<Notice[]>(() =>
    notifications.map(([topic, title, body], i) => ({
      id: String(i),
      topic,
      title,
      body,
      createdAt: new Date(Date.now() - 60000 * (i * 42 + 8)).toISOString(),
      readAt: null,
    })),
  );

  const scope = name + ':alex:1';

  const toggleSidebar = useCallback(() => {
    showAlerts(false);
    switchMenu(false);

    if (desktop) collapse((value) => !value);
    else show((value) => !value);
  }, [desktop]);

  useEffect(() => {
    const query = window.matchMedia('(min-width: 64rem)');

    function sync() {
      setDesktop(query.matches);
      if (query.matches) show(false);
    }

    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (
        event.key !== 'b' ||
        !(event.metaKey || event.ctrlKey) ||
        event.defaultPrevented ||
        event.repeat ||
        (event.target instanceof HTMLElement &&
          (event.target.isContentEditable ||
            event.target.matches('input, textarea')))
      )
        return;

      event.preventDefault();
      toggleSidebar();
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleSidebar]);

  function navigate(next: string) {
    show(false);
    switchMenu(false);
    showAlerts(false);
    go(next);
  }

  function hint(label: string, control: ReactElement) {
    return (
      <Tooltip key={label} disabled={!rail}>
        <TooltipTrigger render={control} delay={100} />
        <TooltipContent role="tooltip" side="right" sideOffset={12}>
          {label}
        </TooltipContent>
      </Tooltip>
    );
  }

  function links(label: string, items: Page[]) {
    return (
      <div className="mt-6">
        <h2
          className={
            rail
              ? 'sr-only'
              : 'text-muted-foreground mb-2 ps-2 text-xs font-medium'
          }
        >
          {label}
        </h2>
        {items.map(([title, Icon, count]) =>
          hint(
            title,
            <a
              aria-label={rail ? title : undefined}
              href={'#' + slug(title)}
              aria-current={page === title ? 'page' : undefined}
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey) return;
                event.preventDefault();
                navigate(title);
              }}
              className="hover:bg-muted aria-[current]:bg-foreground/8 mb-0.5 flex h-8 items-center gap-2 rounded-lg px-2 text-sm whitespace-nowrap aria-[current]:font-medium"
            >
              <Icon size={16} className="shrink-0" />
              {!rail && title}
              {!rail && count !== undefined && (
                <span className="text-muted-foreground ms-auto text-xs tabular-nums">
                  {count}
                </span>
              )}
            </a>,
          ),
        )}
      </div>
    );
  }

  const navigation = (
    <nav
      aria-label="Workspace"
      className="flex h-full flex-col overflow-x-hidden overflow-y-auto px-2 py-2.5"
    >
      <div className="flex h-11 shrink-0 items-center gap-1">
        <Popover open={switching} onOpenChange={switchMenu}>
          {hint(
            workspace,
            <PopoverTrigger
              render={
                <Button
                  variant={rail ? 'ghost' : 'outline'}
                  aria-label={
                    workspaces?.length ? 'Switch workspace' : 'Workspace menu'
                  }
                  className={
                    rail
                      ? 'size-8 p-0'
                      : 'h-11 min-w-0 flex-1 justify-start gap-2 rounded-lg px-2'
                  }
                />
              }
            >
              {logo}
              {!rail && <span className="truncate">{workspace}</span>}
              {!rail && <ChevronsUpDown className="ms-auto shrink-0" />}
            </PopoverTrigger>,
          )}
          <PopoverContent
            align="start"
            className="max-h-[min(34rem,75dvh)] w-72 overflow-y-auto p-1.5"
          >
            <p className="text-muted-foreground p-2 text-xs">
              {workspaces?.length ? 'Workspaces' : 'Current workspace'}
            </p>
            <div className="flex items-center gap-2 px-2 py-1.5 text-sm font-medium">
              {logo}
              <span className="truncate">{workspace}</span>
              <Check size={14} className="ms-auto" />
            </div>
            {workspaces
              ?.filter((item) => item.name !== name)
              .map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="hover:bg-muted flex items-center justify-between gap-2 rounded-md px-2 py-2 text-sm"
                >
                  {item.name}
                  <span className="text-muted-foreground text-xs">
                    {item.product}
                  </span>
                </a>
              ))}
            <Button
              variant="ghost"
              size="sm"
              className="mt-2 w-full justify-start"
              onClick={() => navigate('Settings')}
            >
              <Settings />
              Workspace settings
            </Button>
          </PopoverContent>
        </Popover>
        {!rail && (
          <NotificationCenter
            scopeKey={scope}
            variant="compact"
            items={notices}
            empty={
              <ScreenEmpty
                icon={Bell}
                title="No notifications"
                description="Updates from your team will appear here."
              />
            }
            count={notices.filter((n) => !n.readAt).length}
            open={alerts}
            onOpenChange={showAlerts}
            onActivate={(notice) => navigate(notice.topic)}
            readOnActivate
            read={{
              write: async (notice) => {
                setNotices((items) =>
                  items.map((n) =>
                    n.id === notice.id
                      ? { ...n, readAt: new Date().toISOString() }
                      : n,
                  ),
                );

                return 'confirmed';
              },
              refresh: async () => {},
            }}
          />
        )}
      </div>
      {links('Application', pages)}
      {links('Workspace', settings)}
      {hint(
        person,
        <Button
          variant="ghost"
          aria-label={rail ? person : undefined}
          className={
            rail
              ? 'mt-auto size-8 p-0'
              : 'mt-auto h-auto justify-start gap-2 px-2 py-2'
          }
          onClick={() => navigate('Settings')}
        >
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-sky-100 text-xs text-sky-900">
            {person.slice(0, 1)}
          </span>
          {!rail && (
            <span className="min-w-0 text-start">
              <span className="block truncate">{person}</span>
              <span className="text-muted-foreground block truncate text-xs font-normal">
                {members[0]!.email}
              </span>
            </span>
          )}
        </Button>,
      )}
    </nav>
  );

  return (
    <div className="flex h-dvh min-w-0 gap-1">
      {!mobile && (
        <aside
          data-state={rail ? 'collapsed' : 'expanded'}
          className="bg-muted/25 m-1.5 hidden w-[15rem] shrink-0 rounded-xl border transition-[width] duration-200 ease-linear data-[state=collapsed]:w-[calc(3rem+2px)] motion-reduce:transition-none lg:block"
        >
          {navigation}
        </aside>
      )}
      <Sheet open={mobile} onOpenChange={show}>
        <SheetContent side="left" className="w-72 gap-0 p-0 pt-9">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          {mobile && navigation}
        </SheetContent>
      </Sheet>
      <div className={workspaceLayout} key={page}>
        <div className="bg-background text-muted-foreground sticky top-0 z-30 flex h-(--toolbar-height) items-center gap-2 px-3 text-xs sm:px-4">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Toggle sidebar"
            aria-expanded={desktop ? !collapsed : mobile}
            aria-keyshortcuts="Control+b Meta+b"
            className="size-7"
            onClick={toggleSidebar}
          >
            <PanelLeft />
          </Button>
          <a
            href={'#' + slug(pages[0]![0])}
            className="hover:text-foreground hidden xl:inline"
          >
            Home
          </a>
          <ChevronRight size={13} className="hidden xl:inline" />
          <span className="hidden max-w-32 truncate xl:inline">
            {workspace}
          </span>
          <ChevronRight size={13} className="hidden xl:inline" />
          <span aria-current="page" className="hidden truncate sm:inline">
            {page}
          </span>
          <GlobalSearch
            label="Search workspace"
            renderEmpty={({ clear }) => (
              <ScreenEmpty
                icon={SearchX}
                title="No results found"
                description="Try a different name or search across the workspace."
                action={{ label: 'Clear search', onClick: clear }}
              />
            )}
            scopeKey={scope}
            trigger={
              <Button
                variant="ghost"
                className="h-8 gap-2 px-2 [&>kbd]:hidden lg:[&>kbd]:inline-flex [&>span]:hidden"
              />
            }
            sources={[
              {
                id: 'pages',
                label: 'Pages',
                items: [...pages, ...settings].map(([title]) => ({
                  id: title,
                  title,
                })),
              },
              ...(records
                ? [
                    {
                      id: 'records',
                      label: records.label,
                      items: records.items,
                    },
                  ]
                : []),
            ]}
            onSelect={({ item, sourceId }) =>
              sourceId === 'pages'
                ? navigate(item.title)
                : records?.open(item.id)
            }
          />
        </div>
        {page === 'Settings' && (
          <section className="max-w-xl space-y-6 px-5 py-4">
            <h1 className="text-xl font-semibold">Workspace settings</h1>
            <PropertyList>
              <EditableProperty
                label="Workspace name"
                type="text"
                required
                value={workspace}
                onSave={rename}
              />
              <EditableProperty
                label="Your name"
                type="text"
                required
                value={person}
                onSave={edit}
              />
            </PropertyList>
          </section>
        )}
        {page === 'Members' && (
          <section className="space-y-5 px-5 py-4">
            <h1 className="text-xl font-semibold">Members</h1>
            <DataTable
              caption="Workspace members"
              layout="auto"
              controls={false}
              pagination={false}
              getRowId={(m) => m.id}
              data={members.map((m) =>
                m.id === '1' ? { ...m, name: person } : m,
              )}
              columns={[
                { accessorKey: 'name', header: 'Name' },
                { accessorKey: 'email', header: 'Email' },
                { accessorKey: 'role', header: 'Role' },
              ]}
            />
          </section>
        )}
        {page !== 'Settings' && page !== 'Members' && children}
      </div>
    </div>
  );
}

// Let the page heading and wrapping filters take their natural height. Only
// page-level results grow, so empty cards and dialogs keep their own layout.
const workspaceLayout = [
  'isolate min-w-0 flex-1 overflow-y-auto [--toolbar-height:3.5rem]',
  '[&>:has(>[data-slot=screen-empty],table_[data-slot=screen-empty],[data-slot=file-manager]_[data-slot=screen-empty])]:h-[calc(100%-var(--toolbar-height))]',
  '[&>:has(>[data-slot=screen-empty],table_[data-slot=screen-empty],[data-slot=file-manager]_[data-slot=screen-empty])]:flex',
  '[&>:has(>[data-slot=screen-empty],table_[data-slot=screen-empty],[data-slot=file-manager]_[data-slot=screen-empty])]:flex-col',
  '[&_:is([data-slot=data-table],[data-slot=file-manager]):has([data-slot=screen-empty])]:flex',
  '[&_:is([data-slot=data-table],[data-slot=file-manager]):has([data-slot=screen-empty])]:flex-col',
  '[&_:is([data-slot=data-table],[data-slot=file-manager]):has([data-slot=screen-empty])]:grow',
  // Preserve column headers and fill the remaining table body in both layouts.
  '[&_[data-slot=data-table]:has([data-slot=screen-empty])_[data-slot=data-table-pager]]:hidden',
  '[&_[data-slot=data-table-viewport]:has([data-slot=screen-empty])]:border-dashed',
  '[&_[data-slot=data-table-viewport]:has([data-slot=screen-empty])]:max-h-none',
  '[&_[data-slot=data-table-viewport]:has([data-slot=screen-empty])]:flex-[1_0_auto]',
  '[&_table:has([data-slot=screen-empty])_:is(tbody.block,tbody.block_tr,td,[role=status],[data-slot=screen-empty])]:h-full',
  '[&_table:has([data-slot=screen-empty])]:h-full',
  '[&_table:has([data-slot=screen-empty])]:min-w-0!',
  '[&_table:has([data-slot=screen-empty])]:table-auto',
  '[&_table:has([data-slot=screen-empty])_col]:w-auto!',
  '[&_tbody.block_:is(td,tr):has([data-slot=screen-empty])]:block',
  '[&_td:has([data-slot=screen-empty])]:p-0',
  '[&_td_[data-slot=screen-empty]]:border-0',
  '[&_td_[data-slot=screen-empty]]:shadow-none',
].join(' ');
