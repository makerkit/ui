import {
  Component,
  type ComponentType,
  type ReactNode,
  lazy,
  Suspense,
  useEffect,
  useState,
} from 'react';

import { Toaster } from '@kit/ui/sonner';

type Props = { source: string; index: number; slug: string; embed?: boolean };
const stories = import.meta.glob<{
  default: { render: ComponentType; embed?: ComponentType }[];
}>('../../../previews/*/stories.tsx');

async function load({ source, index, embed }: Props) {
  const mod = await stories['../../../previews/' + source + '/stories.tsx']!();
  const story = mod.default[index]!;
  if (embed && story.embed) return { default: story.embed };
  const View = story.render;
  if (
    ['data-table', 'entity-picker', 'filters', 'timeline', 'calendar'].includes(
      source,
    )
  ) {
    const [{ DealAmountContext }, { renderDealAmount }] = await Promise.all([
      import('../../../previews/data-table/crm'),
      import('../../../previews/money-input/deal'),
    ]);
    return {
      default: () => (
        <DealAmountContext.Provider value={renderDealAmount}>
          <View />
        </DealAmountContext.Provider>
      ),
    };
  }
  return { default: View };
}

export class Boundary extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <p role="alert" className="p-8 text-center">
        This example could not load.{' '}
        <button className="underline" onClick={() => location.reload()}>
          Reload
        </button>
      </p>
    ) : (
      this.props.children
    );
  }
}
function Mounted({
  view: View,
  slug,
  embed,
}: {
  view: ComponentType;
  slug: string;
  embed: boolean;
}) {
  useEffect(() => {
    if (!embed || window.parent === window) return;
    // Only a public story identifier leaves the frame.
    window.parent.postMessage({ type: 'makerkit-ui:ready', slug }, '*');
    function receive(e: MessageEvent) {
      if (e.source !== window.parent || e.data?.type !== 'makerkit-ui:theme')
        return;
      document.documentElement.classList.toggle(
        'dark',
        e.data.theme === 'dark',
      );
    }
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [slug, embed]);
  return (
    <div data-ready={slug}>
      <View />
      <Toaster />
    </div>
  );
}
export default function Canvas(props: Props) {
  const [View] = useState(() => lazy<ComponentType>(() => load(props)));
  const [version, reset] = useState(0);
  useEffect(() => {
    const button = document.getElementById('restart');
    const restart = () => reset((v) => v + 1);
    button?.addEventListener('click', restart);
    return () => button?.removeEventListener('click', restart);
  }, []);
  return (
    <Boundary key={version}>
      <Suspense
        fallback={
          <p role="status" className="p-8 text-center text-sm">
            Loading preview…
          </p>
        }
      >
        <Mounted view={View} slug={props.slug} embed={!!props.embed} />
      </Suspense>
    </Boundary>
  );
}
