'use client';
import type { FormSessionResult } from '@makerkit/forms-client';
import { useRef } from 'react';

import { continuesOnAnswer } from './advance';
import { useAutoContinue } from './auto-continue';
import { listFields, controlId, fieldKey, type Issue } from './model';
import type { RendererProps } from './respondent';
import { isBlank } from './response-content';
import { useResponseState } from './response-state';

export function useResponseNavigation(props: RendererProps) {
  const sessionState = useResponseState(props);

  const {
    session,
    definition,
    server,
    prefix,
    page,
    show,
    attempt,
    report,
    wait,
    markStill,
    finish,
    uploads,
    update,
    journey,
    progress,
    steps,
    index,
    wizard,
    locked,
    onPage,
    focus,
  } = sessionState;

  const running = useRef(false);

  const run = async (task: () => Promise<void>) => {
    if (running.current) {
      return;
    }

    running.current = true;
    wait(true);
    report('');

    try {
      await task();
    } catch {
      report(
        'Could not complete that action. Check your connection and try again.',
      );
    } finally {
      running.current = false;
      wait(false);
    }
  };

  function result(r: FormSessionResult) {
    if (r.kind === 'committed') {
      if (r.receipt.status === 'finalized') {
        finish(r.receipt);
        props.onComplete?.(r.receipt);
      }

      return true;
    }

    if (r.kind === 'rejected') {
      const reasons: Record<string, string> = {
        COLLECTION_CLOSED: 'This form is closed. Contact the organizer.',
        STALE_REVISION: 'This draft has changed. Review the latest version.',
        REQUEST_REJECTED:
          'The request was refused. Check access before retrying.',
      };

      report(
        reasons[r.problem.code] ??
          'This response could not be accepted. Check your answers.',
      );

      focus(r.problem.issues?.[0]);
    }

    if (r.kind === 'blocked') {
      report('Cannot continue. ' + r.reason.replaceAll('_', ' '));
    }

    return false;
  }

  async function next() {
    const browsing = journey && props.readOnly;

    if ((locked && !browsing) || uploads.size) {
      return;
    }

    attempt(!browsing);

    if (journey) {
      const r = await journey.next();

      if ('snapshot' in r) {
        show(r.snapshot);
      }

      if (r.kind === 'blocked') {
        focus(r.issues[0]);
        return;
      }

      if (r.kind === 'ready') {
        attempt(false);
        journey.recordView();
        focus();
        return;
      }

      if (r.kind !== 'end') {
        report('Could not continue. Try again.');
        return;
      }
    } else {
      let checked = progress;

      if (server) {
        const r = await session.preview();

        if (r.kind !== 'ready') {
          report('Unable to check your answers.');
          return;
        }

        checked = r.progress;
        update(checked);
      }

      const selected = checked?.steps[index];
      const another = wizard && checked?.steps[index + 1];

      if (!checked || !(another ? selected?.complete : checked.complete)) {
        focus((another ? selected?.issues : checked?.issues)?.[0]);
        return;
      }

      if (another && selected) {
        if (
          props.saveDraft &&
          definition.formatVersion === 2 &&
          definition.steps.find((s) => s.id === selected.id)?.checkpoint &&
          !result(await session.captureCheckpoint(selected.id))
        ) {
          return;
        }

        page(another.id);
        attempt(false);
        focus();
        return;
      }
    }

    if (props.readOnly) {
      return;
    }

    const token = await props.confirm?.();

    if (token === null) {
      return;
    }

    result(
      await session.finalize(token ? { expectedPreviewToken: token } : {}),
    );
  }

  /** Continue by itself, unless the page still has something to ask. A pick can
   * bring up a follow-up, so the page is read again with the answer in it. */
  async function carryOn(answer: string, live: () => boolean) {
    const open = () =>
      live() &&
      !running.current &&
      !uploads.size &&
      session.getSnapshot().status === 'editing';

    if (!open() || locked) {
      return;
    }

    let page:
      | { ids: ReadonlyArray<string>; issues: ReadonlyArray<Issue> }
      | undefined;

    if (journey) {
      const r = await journey.refresh();

      if (!open() || !('snapshot' in r)) {
        return;
      }

      show(r.snapshot);
      const { current } = r.snapshot;

      if (current) {
        page = { ids: current.fieldIds, issues: current.issues };
      }
    } else {
      let checked = progress;

      if (server) {
        const r = await session.preview();

        if (!open() || r.kind !== 'ready') {
          return;
        }

        checked = r.progress;
        update(checked);
      }

      const now = checked?.steps[index];
      const further = wizard && !!checked?.steps[index + 1];

      page = checked &&
        now && {
          ids: wizard ? now.fieldIds : checked.steps.flatMap((s) => s.fieldIds),
          issues: (further ? now.issues : checked.issues) ?? [],
        };
    }

    if (!page || page.issues.length) {
      return;
    }

    const given = session.getSnapshot().answers;
    const types = new Map(listFields(definition).map((f) => [f.id, f.type]));

    const asks = page.ids.filter(
      (id) => !types.get(id)?.startsWith('calculated'),
    );

    if (
      controlId(prefix, [asks.at(-1) ?? '']) !== answer ||
      asks.some((id) => isBlank(given[id]))
    ) {
      return;
    }

    markStill();
    await run(next);
  }

  const auto = useAutoContinue(
    // Its answer may hide the question below it, so the page decides later.
    (id) =>
      !locked &&
      onPage.some(
        ({ path, field }) =>
          controlId(prefix, path) === id &&
          continuesOnAnswer(field, props.appearance?.[fieldKey(path)]),
      ),
    carryOn,
  );

  async function back() {
    if (journey) {
      const r = await journey.previous();

      if ('snapshot' in r) {
        show(r.snapshot);
        journey.recordView();
      }
    } else {
      page(steps[index - 1]?.id);
    }

    attempt(false);
    focus();
  }

  return { ...sessionState, run, result, next, auto, back };
}
