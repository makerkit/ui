'use client';
import { useRef, useState } from 'react';

import {
  IntegrationCenter,
  type Integration,
  type IntegrationRequest,
} from '@kit/integration-center';
import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';

const apps: Integration[] = [
  {
    id: 'crm',
    name: 'HubSpot',
    category: 'CRM',
    description: 'Import company records and owners.',
    permissions: ['Read companies', 'Read owners'],
    version: 4,
    status: 'connected',
    syncable: true,
    account: 'Acme · Production',
  },
  {
    id: 'billing',
    name: 'Stripe',
    category: 'Billing',
    description: 'Finance manages invoice access.',
    permissions: ['Read invoices'],
    version: 2,
    status: 'connected',
    readOnly: true,
    account: 'Finance',
  },
  {
    id: 'warehouse',
    name: 'Snowflake',
    category: 'Analytics',
    description: 'Export monthly usage summaries.',
    permissions: ['Write usage reports'],
    version: 1,
    status: 'available',
  },
];

const spanish: Record<string, string> = {
  Integrations: 'Integraciones',
  'All apps': 'Todas',
  Installed: 'Instaladas',
  'Needs attention': 'Requieren atención',
  'Search integrations': 'Buscar integraciones',
  'Search apps…': 'Buscar aplicaciones…',
  'No matching integrations': 'Sin resultados',
  'View {name}': 'Ver {name}',
  Details: 'Detalles',
  'Set up': 'Configurar',
  Manage: 'Gestionar',
  'Last sync': 'Última sincronización',
  'App permissions': 'Permisos',
  'Working…': 'Procesando…',
  Close: 'Cerrar',
  'Sync now': 'Sincronizar',
  Connect: 'Conectar',
  'Could not confirm the change. Check the connection before retrying.':
    'No se pudo confirmar el cambio. Revisa la conexión antes de reintentar.',
  'This connection changed. Close and reopen for current details.':
    'La conexión cambió. Cierra y vuelve a abrir.',
};
export default function Enterprise() {
  const [es, language] = useState(false);
  const [items, setItems] = useState(apps);
  const [source, setSource] = useState('company_name');
  const [logs, setLogs] = useState(['42 companies · 09:30']);
  const [failure, simulate] = useState(false);
  const [message, notify] = useState('');
  const attempts = useRef(new Set<string>());
  const [uncertainSync, holdMapping] = useState(false);
  const tr = (en: string, translated: string) => (es ? translated : en);

  async function execute(request: IntegrationRequest<string>) {
    const { action, id, version, requestId } = request;
    await new Promise((resolve) => setTimeout(resolve, 500));

    if (failure) {
      simulate(false);
      attempts.current.add(requestId);
      if (action === 'sync') holdMapping(true);
      throw Error('Demo timeout');
    }

    const retry = attempts.current.delete(requestId);
    if (action === 'sync') holdMapping(false);

    if (action === 'sync')
      setLogs((old) => [tr('Synced', 'Sincronizado') + ' · ' + source, ...old]);

    setItems((old) =>
      old.map((item) =>
        item.id === id && item.version === version
          ? { ...item, version: version + 1, status: 'connected' }
          : item,
      ),
    );

    notify(
      (retry
        ? tr('Retried safely', 'Reintento confirmado')
        : tr('Completed', 'Completado')) +
        ' · ' +
        action,
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">
          {tr('Enterprise marketplace', 'Integraciones empresariales')}
        </h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => language(!es)}>
            {es ? 'English' : 'Español'}
          </Button>
          <Button
            variant="outline"
            aria-pressed={failure}
            onClick={() => simulate(!failure)}
          >
            {tr('Fail next request', 'Simular error')}
          </Button>
        </div>
      </div>
      <p className="text-muted-foreground text-sm">
        {tr(
          'Operators can sync CRM data. Only administrators can disconnect apps. Sample data only.',
          'Los operadores pueden sincronizar el CRM. Solo los administradores pueden desconectar aplicaciones. Datos de ejemplo.',
        )}
      </p>
      {message && <p role="status">{message}</p>}
      <IntegrationCenter
        items={items}
        className="[&_[data-slot=integration-card]]:shadow-none"
        translate={(text) => (es ? (spanish[text] ?? text) : text)}
        allowedActions={() => ['sync', 'connect']}
        onAction={execute}
        filters={[
          {
            id: 'managed',
            label: tr('IT managed', 'Gestionadas por TI'),
            matches: (item) => !!item.readOnly,
          },
        ]}
        renderStatus={(item) => (
          <span className="bg-muted rounded-full px-2 py-1 text-xs">
            {item.readOnly
              ? tr('IT managed', 'Gestionada por TI')
              : item.category}
          </span>
        )}
        renderCard={({ item, trigger, status }) => (
          <>
            <div className="flex items-center justify-between">
              <strong>{item.name}</strong>
              {status}
            </div>
            <p className="text-muted-foreground text-sm">{item.description}</p>
            <div className="mt-auto flex items-center justify-between gap-2">
              <span className="text-xs">
                {item.account ?? tr('Not installed', 'Sin instalar')}
              </span>
              {trigger}
            </div>
          </>
        )}
        renderDetails={(item, { details, pending }) =>
          item.id === 'crm' ? (
            <div className="space-y-4">
              {details}
              <label className="grid gap-1 text-sm">
                {tr('Company source field', 'Campo de empresa')}
                <Input
                  value={source}
                  disabled={pending || uncertainSync}
                  onChange={(e) => setSource(e.target.value)}
                />
              </label>
              {uncertainSync && (
                <p className="text-sm">
                  {tr(
                    'Retry the sync before changing the source field.',
                    'Reintenta la sincronización antes de cambiar el campo.',
                  )}
                </p>
              )}
              <h4 className="text-sm font-medium">
                {tr('Sync history', 'Historial')}
              </h4>
              <ol className="max-h-28 overflow-auto text-sm">
                {logs.map((line, index) => (
                  <li key={index}>{line}</li>
                ))}
              </ol>
            </div>
          ) : undefined
        }
        customActions={(item) =>
          item.id === 'crm' && !uncertainSync
            ? [
                {
                  id: 'test',
                  label: tr('Test connection', 'Probar conexión'),
                  run: execute,
                },
              ]
            : []
        }
      />
    </div>
  );
}
