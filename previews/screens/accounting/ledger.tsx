export const today = '2027-06-24';
export const opening = 1850000;
export const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
export type Kind = 'Invoice' | 'Bill';
export type Line = {
  id: number;
  description: string;
  quantity: number;
  rate: number;
};

export type Entry = {
  id: string;
  kind: Kind;
  contact: string;
  issued: string;
  due: string;
  lines: Line[];
  draft: boolean;
};

export type Payment = {
  id: string;
  reference: string;
  date: string;
  amount: number;
  matched: boolean;
  reconciledHere?: boolean;
};

type Books = { entries: Entry[]; payments: Payment[] };

export const usd = (amount: number) =>
  (amount / 100).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
  });

export function dateLabel(day: string) {
  return new Date(day + 'T12:00:00Z').toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(!day.startsWith('2027-') && { year: 'numeric' }),
    timeZone: 'UTC',
  });
}

export const total = (lines: Line[]) =>
  lines.reduce((sum, line) => sum + line.quantity * line.rate, 0);

export function nextId(kind: Kind, entries: Entry[]) {
  return (
    (kind === 'Invoice' ? 'INV-' : 'BILL-') +
    (1041 + entries.filter((e) => e.kind === kind).length)
  );
}

export function sampleBooks(): Books {
  const entries: Entry[] = [];
  const payments: Payment[] = [];

  function add(
    kind: Kind,
    contact: string,
    description: string,
    amount: number,
    issued: string,
    due: string,
    paid?: string,
    matched = true,
  ) {
    const id = nextId(kind, entries);

    entries.unshift({
      id,
      kind,
      contact,
      issued,
      due,
      lines: [{ id: 1, description, quantity: 1, rate: amount }],
      draft: false,
    });

    if (paid)
      payments.unshift({
        id: 'TX-' + (2100 + payments.length),
        reference: id,
        date: paid,
        amount: kind === 'Invoice' ? amount : -amount,
        matched,
      });
  }

  // Imported records and new payments share the same signed USD cents model.
  const periods = [
    [14500, 9600],
    [21300, 12500],
    [17900, 14100],
    [26500, 13800],
    [24300, 16900],
    [26800, 13200],
  ] as const;

  periods.forEach(([income, cost], i) => {
    const month = '2027-0' + (i + 1) + '-';

    add(
      'Invoice',
      'Paperplane',
      'Creative retainer',
      income * 60,
      month + '01',
      month + '15',
      month + '08',
    );

    add(
      'Bill',
      'Union Studios',
      'Studio lease',
      cost * 60,
      month + '01',
      month + '10',
      month + '10',
    );

    add(
      'Invoice',
      'Lumen Labs',
      'Product design',
      income * 40,
      month + '02',
      month + '16',
      month + '15',
    );

    add(
      'Bill',
      'Atlas Print',
      'Production costs',
      cost * 40,
      month + '05',
      month + '22',
      month + '18',
    );
  });

  add(
    'Invoice',
    'Morrow & Co',
    'Design system',
    486000,
    '2027-06-04',
    '2027-06-18',
  );

  add(
    'Bill',
    'Thread Supply',
    'Packaging samples',
    142050,
    '2027-06-05',
    '2027-06-19',
  );

  add(
    'Invoice',
    'Fieldwork',
    'Retail identity',
    625000,
    '2027-06-07',
    '2027-06-21',
    '2027-06-22',
    false,
  );

  add(
    'Bill',
    'Frame Rentals',
    'Lighting hire',
    87500,
    '2027-06-08',
    '2027-06-25',
    '2027-06-23',
    false,
  );

  add(
    'Invoice',
    'Northstar',
    'Brand guidelines',
    320000,
    '2027-06-10',
    '2027-06-26',
    '2027-06-24',
    false,
  );

  add('Bill', 'Kite Studio', 'Photography', 365000, '2027-06-13', '2027-06-27');

  add(
    'Invoice',
    'Studio Alba',
    'Editorial direction',
    297550,
    '2027-06-14',
    '2027-06-28',
  );

  add(
    'Invoice',
    'Oak & Stone',
    'Storefront design',
    745000,
    '2027-06-16',
    '2027-06-30',
  );

  add('Bill', 'City Freight', 'Delivery', 64800, '2027-06-18', '2027-07-02');
  return { entries, payments };
}

export function project(books: Books) {
  return books.entries.map((entry) => {
    const amount = total(entry.lines);
    const payments = books.payments.filter((p) => p.reference === entry.id);

    const paid = payments.reduce(
      (sum, p) => sum + (p.matched ? Math.abs(p.amount) : 0),
      0,
    );

    const pending = payments.find((p) => !p.matched);
    const balance = amount - paid;

    let status = 'Awaiting payment';

    if (entry.draft) status = 'Draft';
    else if (!balance) status = 'Paid';
    else if (entry.due < today) status = 'Overdue';
    else if (paid) status = 'Part paid';

    return { ...entry, amount, paid, pending, balance, status, payments };
  });
}

export type Row = ReturnType<typeof project>[number];

// For this service business, revenue and costs accrue in full on the issue date.
export function monthlyTotals(lines: Pick<Payment, 'date' | 'amount'>[]) {
  return months.map((month, i) => {
    const monthly = lines.filter((p) =>
      p.date.startsWith('2027-0' + (i + 1) + '-'),
    );

    const income = monthly.reduce((sum, p) => sum + Math.max(p.amount, 0), 0);
    const expenses = monthly.reduce((sum, p) => sum - Math.min(p.amount, 0), 0);
    return { month, income, expenses, net: income - expenses };
  });
}

export type Action =
  | { type: 'create'; entry: Entry }
  | { type: 'revise'; entry: Entry }
  | { type: 'approve'; id: string }
  | { type: 'match'; id: string; matched: boolean }
  | { type: 'pay'; id: string; amount: number };

export function post(books: Books, action: Action): Books {
  if (action.type === 'create') {
    if (books.entries.some((e) => e.id === action.entry.id)) return books;
    return { ...books, entries: [action.entry, ...books.entries] };
  }

  if (action.type === 'revise') {
    return {
      ...books,
      entries: books.entries.map((e) =>
        e.id === action.entry.id && e.kind === action.entry.kind && e.draft
          ? action.entry
          : e,
      ),
    };
  }

  if (action.type === 'match') {
    return {
      ...books,
      payments: books.payments.map((p) =>
        p.id === action.id
          ? { ...p, matched: action.matched, reconciledHere: action.matched }
          : p,
      ),
    };
  }

  if (action.type === 'approve') {
    return {
      ...books,
      entries: books.entries.map((e) =>
        e.id === action.id ? { ...e, draft: false } : e,
      ),
    };
  }

  const row = project(books).find((r) => r.id === action.id);

  if (
    !row ||
    row.draft ||
    row.pending ||
    !Number.isSafeInteger(action.amount) ||
    action.amount <= 0 ||
    action.amount > row.balance
  )
    return books;

  const payment = {
    id: 'TX-' + (2100 + books.payments.length),
    reference: row.id,
    date: today,
    amount: row.kind === 'Invoice' ? action.amount : -action.amount,
    matched: true,
  };

  return { ...books, payments: [payment, ...books.payments] };
}
