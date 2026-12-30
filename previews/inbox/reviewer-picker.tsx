import { useId, useState } from 'react';

import { EntityDisplay, EntityPicker } from '@kit/entity-picker';
import type { Actor } from '@kit/inbox/model';

export function useReviewerPicker(
  options: readonly [Actor, ...Actor[]],
  disabled = false,
) {
  const [reviewer, select] = useState(options[0]);
  const triggerId = useId();

  const picker = (
    <div className="text-muted-foreground flex items-center gap-2 text-xs">
      <span className="hidden @sm/review:inline">Review as</span>
      <EntityPicker
        id={triggerId}
        required
        label="Reviewer"
        options={options}
        getId={(actor) => actor.id}
        getLabel={(actor) => actor.name}
        value={reviewer.id}
        disabled={disabled}
        onChange={(id) => {
          const actor = options.find((option) => option.id === id);
          if (!actor || actor.id === reviewer.id) return;
          select(actor);
          // ReplyReview remounts its controls when the reviewer changes.
          requestAnimationFrame(() =>
            document.getElementById(triggerId)?.focus({ preventScroll: true }),
          );
        }}
        className="border-border/80 bg-background text-foreground h-9 min-w-0 gap-1 rounded-lg px-2!"
        renderValue={(actor) => (
          <>
            <EntityDisplay label={actor.name} size="compact" avatarOnly />
            <span
              aria-hidden
              className="ms-2 hidden text-[13px] font-medium @xs/review:inline"
            >
              {actor.name.split(' ')[0]}
            </span>
          </>
        )}
      />
    </div>
  );

  return { reviewer, picker };
}
