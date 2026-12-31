export type ComposerSuggestion = {
  id: string;
  trigger: '@' | '/';
  label: string;
  value?: string;
  description?: string;
  disabled?: boolean;
};

export type ComposerSearch = {
  trigger: ComposerSuggestion['trigger'];
  query: string;
  signal: AbortSignal;
};

export type ComposerSuggestions =
  | ReadonlyArray<ComposerSuggestion>
  | ((search: ComposerSearch) => Promise<ReadonlyArray<ComposerSuggestion>>);

export type ComposerToken = {
  trigger: ComposerSuggestion['trigger'];
  query: string;
  from: number;
  to: number;
};

export type ComposerCursor = { text: string; caret: number };

function pathAt(
  text: string,
  from: number,
  caret: number,
): ComposerToken | null {
  const quoted = text[from + 1] === '"';
  const start = from + (quoted ? 2 : 1);
  const rest = text.slice(start);

  if (quoted) {
    const quote = rest.search(/["\n]/);
    const past = quote < 0 ? text.length : start + quote;

    if (caret < start || caret > past) {
      return null;
    }

    return {
      trigger: '@',
      query: text.slice(start, caret),
      from,
      to: past + Number(text[past] === '"'),
    };
  }

  // Include route groups and dynamic segments such as app/(site)/[id].
  const word = /^[^\s"'\x60,;:<>!?]*/u.exec(rest)?.[0] ?? '';
  let limit = start + word.length;

  if (from > 0 && text[from - 1] === '(' && text[limit - 1] === ')') {
    limit--;
  }

  if (caret > limit) {
    return null;
  }

  return { trigger: '@', query: text.slice(start, caret), from, to: limit };
}

/** Match the token at a collapsed textarea selection, including its untyped suffix. */
export function composerToken(
  text: string,
  caret: number,
): ComposerToken | null {
  if (!Number.isInteger(caret) || caret < 1 || caret > text.length) {
    return null;
  }

  const line = text.lastIndexOf('\n', caret - 1) + 1;
  const prefix = text.slice(line, caret);
  const command = /^\s*\/([\p{L}\p{N}_-]*)$/u.exec(prefix);

  if (command) {
    const query = command[1] ?? '';
    const tail = /^[\p{L}\p{N}_-]*/u.exec(text.slice(caret))?.[0] ?? '';
    const to = caret + tail.length;

    if (text[to] === '/' || text[to] === '.') {
      return null;
    }

    return { trigger: '/', query, from: caret - query.length - 1, to };
  }

  let from = text.lastIndexOf('@', caret - 1);

  while (from > line && !/[\s([{]/u.test(text[from - 1] ?? '')) {
    from = text.lastIndexOf('@', from - 1);
  }

  if (from < line) {
    return null;
  }

  return pathAt(text, from, caret);
}

function insertionText(item: ComposerSuggestion) {
  const raw = (item.value ?? item.label).trim();
  const value = raw.startsWith(item.trigger) ? raw.slice(1) : raw;

  if (!value || /[\n\r]/.test(value)) {
    return null;
  }

  if (item.trigger === '@' && /[\s,;:!?'"<>\x60]/.test(value)) {
    return '@' + JSON.stringify(value);
  }

  return item.trigger + value;
}

/** Returns a new controlled value and the collapsed selection after insertion. */
export function insertCompletion(
  text: string,
  token: ComposerToken,
  item: ComposerSuggestion,
): ComposerCursor | null {
  if (item.disabled || item.trigger !== token.trigger) {
    return null;
  }

  const opening = text[token.from + 1] === '"' ? 2 : 1;

  const current = composerToken(
    text,
    token.from + opening + token.query.length,
  );

  if (
    !current ||
    current.from !== token.from ||
    current.to !== token.to ||
    current.query !== token.query ||
    current.trigger !== token.trigger
  ) {
    return null;
  }

  const replacement = insertionText(item);

  if (!replacement) {
    return null;
  }

  const suffix = text.slice(token.to);
  const head = text.slice(0, token.from) + replacement;

  if (!suffix) {
    return { text: head + ' ', caret: head.length + 1 };
  }

  return {
    text: head + suffix,
    caret: head.length + Number(suffix.startsWith(' ')),
  };
}

function relevance(item: ComposerSuggestion, query: string) {
  if (!query) {
    return 0;
  }

  const value = (item.value ?? item.label).toLowerCase();

  const labels = [
    value,
    item.label.toLowerCase(),
    value.split('/').at(-1) ?? '',
  ];

  if (labels.includes(query)) {
    return 0;
  }

  if (labels.some((label) => label.startsWith(query))) {
    return 1;
  }

  if (labels.some((label) => label.includes(query))) {
    return 2;
  }

  if (item.description?.toLowerCase().includes(query)) {
    return 3;
  }

  return -1;
}

/** Complete catalogs are ranked locally. Remote results retain server order. */
export function matchCompletions(
  items: ReadonlyArray<ComposerSuggestion>,
  token: ComposerToken,
  remote = false,
) {
  const query = token.query.toLowerCase();
  const unique = new Set<string>();
  const matches: Array<{ item: ComposerSuggestion; score: number }> = [];

  for (const item of items) {
    if (
      item.trigger !== token.trigger ||
      !item.id ||
      unique.has(item.id) ||
      !insertionText(item)
    ) {
      continue;
    }

    const score = remote ? 0 : relevance(item, query);

    if (score >= 0) {
      unique.add(item.id);
      matches.push({ item, score });
    }
  }

  return matches.sort((a, b) => a.score - b.score).map((match) => match.item);
}

export function stepCompletion(
  items: ReadonlyArray<ComposerSuggestion>,
  current: number,
  step: -1 | 1,
) {
  const origin = current < 0 && step === -1 ? 0 : current;

  for (let i = 1; i <= items.length; i++) {
    const index = (origin + items.length + step * i) % items.length;

    if (!items[index]?.disabled) {
      return index;
    }
  }

  return -1;
}

export type ComposerRecall = {
  original: ComposerCursor;
  entries: ReadonlyArray<string>;
  index: number;
};

/** Freeze history while browsing so a newly completed task cannot reorder drafts. */
export function recallPrompt(
  cursor: ComposerCursor,
  direction: 'previous' | 'next',
  options: { history: ReadonlyArray<string>; recall: ComposerRecall | null },
): { cursor: ComposerCursor; recall: ComposerRecall | null } | null {
  const { text, caret } = cursor;

  const current =
    options.recall?.entries[options.recall.index] === text
      ? options.recall
      : null;

  if (direction === 'previous' && text.slice(0, caret).includes('\n')) {
    return null;
  }

  if (direction === 'next' && (!current || text.slice(caret).includes('\n'))) {
    return null;
  }

  const entries =
    current?.entries ?? options.history.filter((entry) => entry.trim());

  const original = current?.original ?? cursor;

  const index =
    (current?.index ?? entries.length) + (direction === 'previous' ? -1 : 1);

  if (index === entries.length) {
    return { cursor: original, recall: null };
  }

  const entry = entries[index];

  if (entry === undefined) {
    return null;
  }

  return {
    cursor: { text: entry, caret: entry.length },
    recall: { entries, index, original },
  };
}

type KeyInput = {
  key: string;
  isComposing?: boolean;
  keyCode?: number;
  shiftKey?: boolean;
  metaKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  repeat?: boolean;
};

/** One shortcut policy for the built-in textarea and alternative editors. */
export function composerShortcut(
  event: KeyInput,
  state: { open: boolean; active: boolean; composing?: boolean },
) {
  if (
    state.composing ||
    event.isComposing ||
    event.keyCode === 229 ||
    event.shiftKey ||
    event.ctrlKey ||
    event.altKey ||
    event.metaKey
  ) {
    return 'native';
  }

  if (event.key === 'Enter' && event.repeat) {
    return 'consume';
  }

  if (state.open) {
    if (event.key === 'Escape') {
      return 'dismiss';
    }

    if (event.key === 'ArrowUp') {
      return 'previous-option';
    }

    if (event.key === 'ArrowDown') {
      return 'next-option';
    }

    if ((event.key === 'Tab' || event.key === 'Enter') && state.active) {
      return 'accept';
    }

    if (event.key === 'Enter') {
      return 'consume';
    }
  }

  if (event.key === 'Enter') {
    return 'submit';
  }

  if (event.key === 'ArrowUp') {
    return 'previous';
  }

  if (event.key === 'ArrowDown') {
    return 'next';
  }

  return 'native';
}
