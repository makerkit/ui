export interface FileChange {
  path: string;
  before: string;
  after: string;
}

export interface DiffHunk {
  id: string;
  /** Zero-based indexes before and after the proposed edit. */
  beforeStart: number;
  afterStart: number;
  removed: number;
  added: number;
}

export interface FilePatch {
  beforeLines: ReadonlyArray<string>;
  afterLines: ReadonlyArray<string>;
  hunks: ReadonlyArray<DiffHunk>;
  added: number;
  removed: number;
  /** Some ranges exceeded the alignment budget and are shown as replacements. */
  coarse: boolean;
}

/** Bound to the complete input, independently of the number of context lines shown. */
export interface DiffSelection extends FileChange {
  ids: ReadonlyArray<string>;
}

interface RangePair {
  start: number;
  end: number;
  rightStart: number;
  rightEnd: number;
}

interface Alignment {
  left: ReadonlyArray<number>;
  right: ReadonlyArray<number>;
  hunks: Array<DiffHunk>;
  remaining: number;
  coarse: boolean;
}

function lines(text: string) {
  // Keep each terminator attached, including a lone CR or a missing final newline.
  return text.match(/[^\r\n]*(?:\r\n|[\r\n])|[^\r\n]+$/g) ?? [];
}

function trim({ left, right }: Alignment, range: RangePair) {
  let { start, end, rightStart, rightEnd } = range;

  while (
    start < end &&
    rightStart < rightEnd &&
    left[start] === right[rightStart]
  ) {
    start++;
    rightStart++;
  }

  while (
    start < end &&
    rightStart < rightEnd &&
    left[end - 1] === right[rightEnd - 1]
  ) {
    end--;
    rightEnd--;
  }

  return { start, end, rightStart, rightEnd };
}

function append(alignment: Alignment, range: RangePair) {
  const { start, end, rightStart, rightEnd } = range;

  if (start === end && rightStart === rightEnd) {
    return;
  }

  alignment.hunks.push({
    id: 'h' + String(alignment.hunks.length + 1),
    beforeStart: start,
    afterStart: rightStart,
    removed: end - start,
    added: rightEnd - rightStart,
  });
}

function cells({ start, end, rightStart, rightEnd }: RangePair) {
  return (end - start + 1) * (rightEnd - rightStart + 1);
}

function align(alignment: Alignment, span: RangePair) {
  const range = trim(alignment, span);
  const { start, end, rightStart, rightEnd } = range;

  if (start === end || rightStart === rightEnd) {
    append(alignment, range);
    return;
  }

  const size = cells(range);

  if (size > alignment.remaining) {
    alignment.coarse = true;
    append(alignment, range);
    return;
  }

  alignment.remaining -= size;
  const width = rightEnd - rightStart + 1;
  const offset = (i: number, j: number) => (i - start) * width + j - rightStart;
  const scores = new Uint32Array(size);
  const { left, right } = alignment;

  for (let i = end - 1; i >= start; i--) {
    for (let j = rightEnd - 1; j >= rightStart; j--) {
      const at = offset(i, j);

      scores[at] =
        left[i] === right[j]
          ? 1 + scores[at + width + 1]!
          : Math.max(scores[at + 1]!, scores[at + width]!);
    }
  }

  let i = start;
  let j = rightStart;
  let pending = i;
  let other = j;

  while (i < end && j < rightEnd) {
    const at = offset(i, j);

    if (left[i] === right[j]) {
      append(alignment, {
        start: pending,
        end: i,
        rightStart: other,
        rightEnd: j,
      });

      pending = ++i;
      other = ++j;
    } else if (scores[at + width]! >= scores[at + 1]!) {
      i++;
    } else {
      j++;
    }
  }

  append(alignment, { start: pending, end, rightStart: other, rightEnd });
}

function positions(items: ReadonlyArray<number>, start: number, end: number) {
  const found = new Map<number, number>();

  for (let i = start; i < end; i++) {
    const token = items[i]!;
    found.set(token, found.has(token) ? -1 : i);
  }

  return found;
}

// Partition a large middle at an increasing sequence of unique common lines.
// This preserves small independent edits far apart without a quadratic matrix.
function alignLarge(alignment: Alignment, range: RangePair) {
  const { start, end, rightStart, rightEnd } = range;
  const a = positions(alignment.left, start, end);
  const b = positions(alignment.right, rightStart, rightEnd);
  type Match = { i: number; j: number; previous: Match | undefined };
  const tails: Array<Match> = [];

  for (const [token, i] of a) {
    const j = b.get(token);

    if (i < 0 || j === undefined || j < 0) {
      continue;
    }

    let lo = 0;
    let hi = tails.length;

    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);

      if (tails[mid]!.j < j) {
        lo = mid + 1;
      } else {
        hi = mid;
      }
    }

    tails[lo] = { i, j, previous: tails[lo - 1] };
  }

  const anchors: Array<Match> = [];
  let last = tails.at(-1);

  while (last) {
    anchors.push(last);
    last = last.previous;
  }

  let prev = start;
  let other = rightStart;

  for (const { i, j } of anchors.reverse()) {
    if (i !== prev || j !== other) {
      align(alignment, { start: prev, end: i, rightStart: other, rightEnd: j });
    }

    prev = i + 1;
    other = j + 1;
  }

  align(alignment, { start: prev, end, rightStart: other, rightEnd });
}

export function diffFile({ before, after }: FileChange): FilePatch {
  const beforeLines = lines(before);
  const afterLines = lines(after);
  const tokens = new Map<string, number>();

  const token = (line: string) => {
    const value = tokens.get(line);

    if (value !== undefined) {
      return value;
    }

    const id = tokens.size;
    tokens.set(line, id);
    return id;
  };

  const alignment: Alignment = {
    left: beforeLines.map(token),
    right: afterLines.map(token),
    remaining: 1_000_000,
    coarse: false,
    hunks: [],
  };

  const range = trim(alignment, {
    start: 0,
    end: beforeLines.length,
    rightStart: 0,
    rightEnd: afterLines.length,
  });

  if (
    cells(range) > alignment.remaining &&
    range.start < range.end &&
    range.rightStart < range.rightEnd
  ) {
    alignLarge(alignment, range);
  } else {
    align(alignment, range);
  }

  const { hunks, coarse } = alignment;

  return {
    beforeLines,
    afterLines,
    hunks,
    coarse,
    added: hunks.reduce((sum, hunk) => sum + hunk.added, 0),
    removed: hunks.reduce((sum, hunk) => sum + hunk.removed, 0),
  };
}

export function selectHunks(
  { path, before, after }: FileChange,
  ids: ReadonlyArray<string>,
): DiffSelection {
  return { path, before, after, ids: [...ids] };
}

export function checkDiffSelection(
  file: FileChange,
  selection: DiffSelection,
  patch: FilePatch,
): 'valid' | 'stale' | 'invalid' {
  if (
    selection.path !== file.path ||
    selection.before !== file.before ||
    selection.after !== file.after
  ) {
    return 'stale';
  }

  if (!Array.isArray(selection.ids)) {
    return 'invalid';
  }

  const allowed = new Set(patch.hunks.map((hunk) => hunk.id));
  const ids = new Set(selection.ids);

  return ids.size === selection.ids.length &&
    [...ids].every((id) => allowed.has(id))
    ? 'valid'
    : 'invalid';
}

/** Pure reconstruction only. Check revision and access again in the application's atomic write. */
export function applyHunks(
  file: FileChange,
  currentText: string,
  selection: DiffSelection,
): { status: 'applied'; text: string } | { status: 'stale' | 'invalid' } {
  if (currentText !== file.before) {
    return { status: 'stale' };
  }

  const patch = diffFile(file);
  const status = checkDiffSelection(file, selection, patch);

  if (status !== 'valid') {
    return { status };
  }

  const chosen = new Set(selection.ids);
  let cursor = 0;
  const pieces: Array<string> = [];

  for (const hunk of patch.hunks) {
    if (!chosen.has(hunk.id)) {
      continue;
    }

    pieces.push(patch.beforeLines.slice(cursor, hunk.beforeStart).join(''));

    pieces.push(
      patch.afterLines
        .slice(hunk.afterStart, hunk.afterStart + hunk.added)
        .join(''),
    );

    cursor = hunk.beforeStart + hunk.removed;
  }

  pieces.push(patch.beforeLines.slice(cursor).join(''));
  return { status: 'applied', text: pieces.join('') };
}
