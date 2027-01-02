// Embedded apps report through the host. Only direct explorer visits use this site ID.
type DemoEvent =
  | 'demo-opened'
  | 'demo-viewed'
  | 'demo-interacted'
  | 'demo-completed'
  | 'demo-code-opened'
  | 'demo-reset';

export function trackScreen(event: DemoEvent, slug?: string) {
  if (!slug || window.parent !== window) return;

  const { umami } = window as Window & {
    umami?: { track: (name: DemoEvent, data: Record<string, string>) => void };
  };

  umami?.track(event, { app: slug, source: 'explorer' });
}
