// Adapted from Internal Tools shared/csv. Keep headers positional until mapping.
export interface CsvLimits {
  rows?: number;
  columns?: number;
  cell?: number;
  bytes?: number;
}
export function parseCsv(
  text: string,
  {
    rows = 10000,
    columns = 256,
    cell = 32768,
    bytes = 2_000_000,
  }: CsvLimits = {},
) {
  if (
    text.length > bytes ||
    new TextEncoder().encode(text).length > bytes ||
    text.includes('\0')
  ) {
    throw Error('Check file size and UTF-8 encoding');
  }

  const records: Array<Array<string>> = [];

  let record: Array<string> = [],
    value = '',
    quoted = false,
    closed = false;

  function finish(line: boolean) {
    if (record.length >= columns) {
      throw Error('Too many columns');
    }

    record.push(value);

    if (line) {
      if (records.length > rows) {
        throw Error('Too many records');
      }

      if (records[0] && record.length > records[0].length) {
        throw Error('Unexpected extra cells');
      }

      records.push(record);
      record = [];
    }

    value = '';
    closed = false;
  }

  for (let i = text.startsWith('\ufeff') ? 1 : 0; i < text.length; i++) {
    const ch = text[i]!;

    if (quoted) {
      if (ch !== '"') {
        value += ch;
      } else if (text[i + 1] === '"') {
        value += '"';
        i++;
      } else {
        quoted = false;
        closed = true;
      }
    } else if (ch === ',') {
      finish(false);
    } else if (ch === '\n' || ch === '\r') {
      if (value || record.length || closed) {
        finish(true);
      }

      if (ch === '\r' && text[i + 1] === '\n') {
        i++;
      }
    } else if (closed || (ch === '"' && value)) {
      throw Error('Malformed CSV');
    } else if (ch === '"') {
      quoted = true;
    } else {
      value += ch;
    }

    if (value.length > cell) {
      throw Error('Cell too long');
    }
  }

  if (quoted) {
    throw Error('Unclosed quoted field');
  }

  if (value || record.length || closed) {
    finish(true);
  }

  const headers = records.shift();

  if (!headers?.some((h) => h.trim())) {
    throw Error('Missing header');
  }

  return { headers, rows: records };
}
export async function readCsv(file: File, limits: CsvLimits = {}) {
  if (file.size > (limits.bytes ?? 2_000_000)) {
    throw Error('File too large');
  }

  return parseCsv(
    new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()),
    limits,
  );
}
export function toCsv(
  records: ReadonlyArray<ReadonlyArray<string | number | boolean | null>>,
) {
  return (
    '\ufeff' +
    records
      .map((row) =>
        row
          .map((cell) => {
            let text = String(cell ?? '');

            if (
              typeof cell === 'string' &&
              /^[\s'\p{Cc}]*[=+@\-\t\r\n]/u.test(cell)
            ) {
              text = "'" + text;
            }

            return /[",\r\n]/.test(text) || text.trim() !== text
              ? '"' + text.replaceAll('"', '""') + '"'
              : text;
          })
          .join(','),
      )
      .join('\r\n') +
    '\r\n'
  );
}
