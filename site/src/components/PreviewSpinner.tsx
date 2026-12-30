import { LoaderCircle } from 'lucide-react';

export default function PreviewSpinner({ embed = false }: { embed?: boolean }) {
  return (
    <div
      role="status"
      className={
        'grid place-items-center ' + (embed ? 'min-h-dvh' : 'min-h-72')
      }
    >
      <LoaderCircle
        aria-hidden="true"
        className="text-muted-foreground size-6 motion-safe:animate-spin"
      />
      <span className="sr-only">Loading preview…</span>
    </div>
  );
}
