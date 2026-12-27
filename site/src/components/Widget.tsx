import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ComponentType,
} from 'react';

import { Boundary } from './Canvas';

const modules = import.meta.glob<{ default: ComponentType }>([
  '../widgets/*.tsx',
  '../../../previews/{calendar,importer,notification-center}/minimal.tsx',
]);

export default function Widget({ file }: { file: string }) {
  const [View] = useState(() => lazy(modules[file]!));
  const [version, setVersion] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const panel = root.current!.closest('[data-widget]')!;
    const reset = () => setVersion((v) => v + 1);
    panel.addEventListener('reset-example', reset);
    return () => panel.removeEventListener('reset-example', reset);
  }, []);
  return (
    <div ref={root}>
      <Boundary key={version}>
        <Suspense fallback={<p role="status">Loading example…</p>}>
          <View />
        </Suspense>
      </Boundary>
    </div>
  );
}
