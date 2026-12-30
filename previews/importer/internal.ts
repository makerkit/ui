import type {
  ImportAdapter,
  Preview,
  Run,
  PreviewRow,
} from '@kit/importer/model';

type Failure = { row: number; reasons: Record<string, string> };
export type ToolsReport = {
  total: number;
  create: number;
  update: number;
  unchanged: number;
  invalid: number;
  partial: boolean;
  ignored: string[];
  unmapped: string[];
  failures: Failure[];
  statuses: Record<string, number>;
  unresolved?: number;
};
export type ToolsRun = {
  status: 'queued' | 'done' | 'failed' | 'stalled';
  error: string | null;
  created: number;
  updated: number;
  unchanged: number;
  failed: number;
  failures: Failure[];
  total: number;
};
export type Body = { format: 'csv' | 'json'; content: string; run: boolean };
export interface ToolsTransport {
  post: (
    path: string,
    body: Body,
    signal: AbortSignal,
  ) => Promise<{ report: ToolsReport; runId?: string }>;
  get: (path: string, signal: AbortSignal) => Promise<ToolsRun>;
}
export function endpoint(
  team: string,
  module: 'imports' | 'exports',
  name: string,
) {
  return (
    '/api/' +
    (team ? 't/' + encodeURIComponent(team) + '/' : '') +
    module +
    '/' +
    encodeURIComponent(name)
  );
}
export function exportUrl(
  team: string,
  name: string,
  list: string,
  format: 'csv' | 'json',
) {
  const params = new URL(list).searchParams;
  params.set('format', format);
  return endpoint(team, 'exports', name) + '?' + params;
}
function failures(file: string, items: Failure[]): PreviewRow[] {
  const messages = new Map([
    ['unknown_person', 'Choose an eligible owner'],
    ['unresolved', 'Check the linked record'],
    ['invalid_value', 'Check the field value'],
    ['not_allowed', 'Check this workflow transition'],
  ]);

  return items.map(({ row, reasons }) => ({
    id: String(row),
    row,
    file,
    action: 'rejected',
    values: {},
    issues: Object.entries(reasons).map(([field, category]) => ({
      field,
      category,
      message: messages.get(category) ?? 'Correct this row in the source file',
    })),
  }));
}
export function dryRun(r: ToolsReport, file: string, token: string): Preview {
  return {
    token,
    mode: r.partial ? 'partial' : 'atomic',
    counts: {
      total: r.total,
      created: r.create,
      updated: r.update,
      unchanged: r.unchanged,
      rejected: r.invalid,
      pending: 0,
    },
    rows: failures(file, r.failures),
    notes: [
      'Only reported failures are listed. Correct them in the file and check it again.',
      ...r.ignored.map((s) => 'Ignored · ' + s),
      ...r.unmapped.map((s) => 'Unmapped · ' + s),
      ...Object.entries(r.statuses).map(([s, n]) => s + ' · ' + n),
    ],
  };
}
export function toolsStatus(id: string, r: ToolsRun, file: string): Run {
  const counts = {
    total: r.total,
    created: r.created,
    updated: r.updated,
    unchanged: r.unchanged,
    rejected: r.failed,
    pending: r.total - r.created - r.updated - r.unchanged - r.failed,
  };

  return {
    id,
    status: r.status === 'done' ? 'completed' : r.status,
    counts,
    files: [file],
    ...(r.status === 'done'
      ? { receipt: { counts, rows: failures(file, r.failures) } }
      : {}),
    ...(r.status === 'stalled'
      ? { message: 'The job has stalled. Ask the operator to check the queue.' }
      : {}),
    ...(r.status === 'failed'
      ? { message: 'The job failed. Review the file and current permissions.' }
      : {}),
  };
}
export function internalAdapter(
  scope: string,
  team: string,
  name: string,
  transport: ToolsTransport,
  maxBytes: number,
): ImportAdapter {
  const path = endpoint(team, 'imports', name);
  let checked: { token: string; body: Body; name: string } | undefined;
  const files = new Map<string, string>();

  return {
    scope,
    accept: ['.csv', '.json'],
    maxBytes,
    requestId: () => crypto.randomUUID(),
    async preview({ file }, { requestId: token, signal }) {
      if (file.size > maxBytes) throw Error('File too large');

      const body: Body = {
        content: new TextDecoder('utf-8', { fatal: true }).decode(
          await file.arrayBuffer(),
        ),
        format: file.name.toLowerCase().endsWith('.json') ? 'json' : 'csv',
        run: false,
      };

      const { report } = await transport.post(path, body, signal);
      signal.throwIfAborted();
      checked = { token, body, name: file.name };
      return dryRun(report, file.name, token);
    },
    async start(token, { signal }) {
      const input = checked;

      if (!input || input.token !== token)
        return { ok: false, message: 'Check the file again.' };

      checked = undefined;

      const { runId } = await transport.post(
        path,
        { ...input.body, run: true },
        signal,
      );

      if (!runId) throw Error('Unknown outcome');
      files.set(runId, input.name);

      return {
        ok: true,
        value: { id: runId, status: 'queued', files: [input.name] },
      };
    },
    async status(id, signal) {
      return toolsStatus(
        id,
        await transport.get(path + '?run=' + encodeURIComponent(id), signal),
        files.get(id) ?? name,
      );
    },
  };
}

// Use in the Internal Tools app with its authenticated same-origin transport.
// Neither constructing this adapter nor opening the dialog performs a GET.
export function internalExport(
  scope: string,
  team: string,
  name: string,
  list: string,
  total: number,
  usage: { left: number; resetsAt: string },
  download: (url: string) => void,
): import('@kit/importer/model').ExportAdapter {
  const query = new URL(list).search;

  return {
    scope: JSON.stringify([scope, team, name, query]),
    scopes: [
      {
        mode: 'matching',
        query,
        except: [],
        count: total,
        label: 'Current filtered list',
      },
    ],
    formats: ['csv', 'json'],
    requestId: () => crypto.randomUUID(),
    async request({ format }) {
      if (total > usage.left)
        return {
          ok: false,
          message: 'Daily allowance reached. Resets ' + usage.resetsAt,
        };

      if (format !== 'csv' && format !== 'json')
        return { ok: false, message: 'Unsupported format.' };
      // There is no export job in this module. Only a prepared download action.
      return {
        ok: true,
        value: {
          id: format,
          status: 'ready',
          message: 'Downloading consumes usage and records an audit event.',
        },
      };
    },
    download(format) {
      if (format !== 'csv' && format !== 'json')
        throw Error('Unsupported format');

      download(exportUrl(team, name, list, format));
    },
  };
}
