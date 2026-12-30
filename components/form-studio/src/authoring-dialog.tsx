'use client';
import { Button } from '@kit/ui/button';
import { Dialog, DialogTitle, DialogContent } from '@kit/ui/dialog';

import { useAuthoring } from './authoring';
import type { BuilderProps } from './builder';
import { prepareStudioPublication, reviewEdit } from './model';
import {
  OutcomeEditor,
  FormPublicationReview,
  FormVersionHistory,
  Differences,
} from './publication';
import { FormThemeEditor } from './simulation';

export function AuthoringDialog({
  session,
  props,
}: {
  session: ReturnType<typeof useAuthoring>;
  props: BuilderProps;
}) {
  const {
    draft,
    extensions,
    revisions,
    report,
    modal,
    open,
    candidate,
    pending,
    wait,
    prompt,
    write,
    proposal,
    propose,
    d,
    workingVersion,
    studio,
    persist,
  } = session;

  return (
    <>
      {' '}
      <Dialog
        open={!!modal}
        onOpenChange={(v) => {
          if (!v && !pending) {
            open('');
          }
        }}
      >
        <DialogContent
          className={
            'max-h-[85dvh] overflow-auto ' +
            (modal === 'History' ? 'sm:max-w-5xl' : '')
          }
        >
          <DialogTitle>{modal}</DialogTitle>
          {modal === 'Design' && <FormThemeEditor studio={studio} />}
          {modal === 'Endings' && props.saveOutcomes && (
            <OutcomeEditor
              studio={studio}
              save={props.saveOutcomes}
              close={() => open('')}
            />
          )}
          {modal === 'Code' && (
            <pre className="overflow-auto text-xs">
              {JSON.stringify(d, null, 2)}
            </pre>
          )}
          {modal === 'History' && (
            <FormVersionHistory
              studio={studio}
              revisions={revisions}
              close={() => open('')}
            />
          )}
          {modal === 'Publish' && candidate && (
            <FormPublicationReview
              studio={studio}
              name={props.name}
              candidate={candidate}
              previous={revisions.find(
                (r) => r.id === candidate.expectedPublishedRevisionId,
              )}
              pending={pending}
              confirm={(cutover) =>
                void persist(
                  candidate,
                  prepareStudioPublication(
                    candidate,
                    crypto.randomUUID(),
                    cutover,
                  ),
                )
              }
            />
          )}
          {modal === 'Suggestions' && (
            <>
              <textarea
                className="rounded border p-3"
                disabled={pending}
                aria-label="Describe the change"
                value={prompt}
                onChange={(e) => {
                  write(e.target.value);
                  propose(undefined);
                }}
              />
              <Button
                disabled={!prompt.trim() || pending}
                onClick={async () => {
                  const c = draft.capture();
                  wait(true);

                  try {
                    const commands = await props.suggest!(c, prompt);

                    const result = reviewEdit(
                      c.definition,
                      commands,
                      extensions,
                    );

                    if (!result.ok) {
                      throw Error();
                    }

                    propose({
                      after: result.value,
                      commands,
                      version: c.workingVersion,
                    });
                  } catch {
                    report('No valid suggestion.');
                    open('');
                  } finally {
                    wait(false);
                  }
                }}
              >
                Generate proposal
              </Button>
              {proposal && (
                <>
                  <Differences
                    studio={studio}
                    before={d}
                    after={proposal.after}
                  />
                  <Button
                    disabled={pending || workingVersion !== proposal.version}
                    onClick={() => {
                      if (
                        studio.apply(
                          proposal.commands,
                          undefined,
                          proposal.version,
                        )
                      ) {
                        open('');
                      }
                    }}
                  >
                    Apply proposal
                  </Button>
                </>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
