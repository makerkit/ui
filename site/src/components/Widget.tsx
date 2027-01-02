import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ComponentType,
} from 'react';

import type { WorkspaceOptions } from '../../../previews/screens/workspace';
import { Boundary, PreviewBridge } from './Canvas';
import PreviewSpinner from './PreviewSpinner';

const modules = import.meta.glob<{ default: ComponentType<WorkspaceOptions> }>([
  '../../../previews/{integration-center,document-builder,logic-engine}/index.tsx',
  '../../../previews/logic-engine/{expenses,renewals,support}.tsx',
  '../widgets/*.tsx',
  '../../../previews/screens/*.tsx',
  '!../../../previews/screens/{workspace,empty-state,record-views,decision-rules,demo-completion}.tsx',
  '!../widgets/form-studio.tsx',
  '../../../previews/agentic/{compose,history,tools,minimal,queue,plan,question,tasks,evidence,revisions}.tsx',
  '../../../previews/{calendar,importer,notification-center}/minimal.tsx',
]);

if (process.env.NEXT_PUBLIC_ENABLE_FORM_STUDIO === 'true') {
  modules['../widgets/form-studio.tsx'] = () =>
    import('../widgets/form-studio');
}

export default function Widget({
  file,
  defer = false,
  embed,
  workspaces,
}: {
  file: string;
  defer?: boolean;
  embed?: string;
} & WorkspaceOptions) {
  const [visited, visit] = useState(!defer);
  const [View] = useState(() => lazy(modules[file]!));
  const [version, setVersion] = useState(0);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const panel = root.current!.closest<HTMLElement>('[data-widget]')!;
    const reset = () => setVersion((v) => v + 1);
    const show = () => visit(true);
    // The first switch may happen before this island hydrates.
    if (!panel.hidden) show();
    panel.addEventListener('show-example', show, { once: true });
    panel.addEventListener('reset-example', reset);

    return () => {
      panel.removeEventListener('show-example', show);
      panel.removeEventListener('reset-example', reset);
    };
  }, []);

  return (
    <div ref={root}>
      <Boundary key={version} embed={embed}>
        <Suspense
          fallback={
            <PreviewSpinner area={workspaces || embed ? 'screen' : 'example'} />
          }
        >
          {visited && (
            <PreviewBridge slug={embed}>
              <View {...(workspaces && { workspaces })} />
            </PreviewBridge>
          )}
        </Suspense>
      </Boundary>
    </div>
  );
}
