'use client';
import { useState } from 'react';

import { ImportWizard, toCsv, type Preview, type Run } from '@kit/importer';
import { Button } from '@kit/ui/button';

import { exampleContacts, exampleProducts, localCrm } from './records';
import { advanced, changes, correct, Records, saveFile } from './table';

function Workflow({ inventory, scope }: { inventory: boolean; scope: string }) {
  const [app] = useState(() => localCrm(inventory, scope));
  const [list, view] = useState(false);
  const [changed, mark] = useState(false);
  const name = inventory ? 'products' : 'contacts';

  function rejects(source: Preview | Run, corrected = false) {
    const rows = 'token' in source ? source.rows : (source.receipt?.rows ?? []);
    const keys = Object.keys(app.fields);

    saveFile(
      corrected ? 'corrected.csv' : 'rejected.csv',
      toCsv([
        keys.map((k) => app.fields[k]!.label),
        ...rows
          .filter((r) => r.action === 'rejected')
          .map((r) =>
            keys.map(
              (k) =>
                (corrected ? r.corrected?.[k] : undefined) ??
                r.original?.[k] ??
                '',
            ),
          ),
      ]),
    );
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button
          variant={list ? 'outline' : 'secondary'}
          size="sm"
          onClick={() => view(false)}
        >
          Import {name}
        </Button>
        <Button
          variant={list ? 'secondary' : 'outline'}
          size="sm"
          onClick={() => view(true)}
        >
          Open {name}
        </Button>
      </div>
      <div hidden={list}>
        <ImportWizard
          fields={app.fields}
          adapter={app.adapter}
          destination={scope + ' · ' + (inventory ? 'Inventory' : 'Contacts')}
          sampleFile={() =>
            new File(
              [inventory ? exampleProducts : exampleContacts],
              name + '.csv',
              { type: 'text/csv' },
            )
          }
          requireMapping
          fileHelp={
            <div className="flex flex-1 flex-wrap items-center justify-between gap-2">
              <span className="text-muted-foreground hidden text-xs @2xl:inline">
                Try a sample with{' '}
                {inventory
                  ? 'SKUs, prices and stock errors'
                  : 'duplicates, missing links and stage labels'}
                .
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  saveFile(
                    name + '.csv',
                    inventory ? exampleProducts : exampleContacts,
                  )
                }
              >
                Download sample CSV
              </Button>
            </div>
          }
          renderTable={(rows) => advanced(rows, app.fields, inventory)}
          renderEditor={correct}
          renderChanges={changes}
          onDownload={(source) => rejects(source)}
          onDownloadCorrections={(source) => rejects(source, true)}
          onComplete={() => mark(false)}
          onView={() => view(true)}
          renderLayout={(step, content) => (
            <>
              {content}
              {step === 'Confirm' && (
                <details>
                  <summary className="text-muted-foreground cursor-pointer text-xs">
                    Demo controls for confirmation
                  </summary>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={changed}
                    onClick={() => {
                      app.change();
                      mark(true);
                    }}
                  >
                    {changed
                      ? 'Another teammate edited a record'
                      : 'Simulate concurrent edit'}
                  </Button>
                </details>
              )}
            </>
          )}
        />
      </div>
      {list && (
        <Records data={app.records()} inventory={inventory} access={scope} />
      )}
    </>
  );
}
export function Workspace({
  inventory = false,
  center = false,
}: {
  inventory?: boolean;
  center?: boolean;
}) {
  const [team, switchTeam] = useState('Studio');
  const [allowed, grant] = useState(true);

  return (
    <div className="space-y-5">
      <div className="text-muted-foreground flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="me-auto">{team} · Sample workspace</span>
        <details>
          <summary className="cursor-pointer py-1 hover:underline">
            Demo controls
          </summary>
          <div className="flex flex-wrap gap-1">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => switchTeam(team === 'Studio' ? 'North' : 'Studio')}
            >
              Switch account
            </Button>
            <Button size="sm" variant="ghost" onClick={() => grant(!allowed)}>
              {allowed ? 'Revoke access' : 'Restore access'}
            </Button>
          </div>
        </details>
      </div>
      {allowed && center && <Records key={team} access={team} />}
      {allowed && !center && (
        <Workflow key={team} inventory={inventory} scope={team} />
      )}
      {!allowed && (
        <p role="alert">You no longer have access to these transfers.</p>
      )}
    </div>
  );
}
export function ContactImport() {
  return (
    <main className="mx-auto w-full max-w-5xl min-w-0 space-y-5 p-3 sm:p-6">
      <Workflow inventory={false} scope="Studio" />
    </main>
  );
}
export default function Contacts() {
  return <Workspace />;
}
