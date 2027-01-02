import type { ApprovalItem, ApprovalWrite } from '@kit/approvals';

export const accounts = [
  { name: 'Operating', digits: '4092', opening: 5968442 },
  { name: 'Payroll', digits: '0683', opening: 3200000 },
  { name: 'Tax reserve', digits: '5821', opening: 1875000 },
];

export const vendors = [
  'Atlas Supply',
  'Pine Street Offices',
  'Orbit Freight',
  'Vela Creative',
];
export const shops = ['Cloudhost', 'Union Coffee', 'City Rail', 'Studio Tools'];
export const usd = (cents: number) =>
  (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });

export type Card = {
  digits: string;
  name: string;
  holder: string;
  limit: number;
  frozen: boolean;
  color: string;
};

export type Entry = {
  id: string;
  day: number;
  account: string;
  name: string;
  amount: number;
  type: 'Deposit' | 'Payment' | 'Transfer' | 'Card';
  card?: string;
  reference: string;
};

type Decision = 'approved' | 'declined';

export type Payment = ApprovalItem<object, Decision> & {
  amount: number;
  account: string;
  payee: string;
  reference: string;
};

export type Bank = {
  entries: Entry[];
  payments: Payment[];
  cards: Card[];
};

type Movement = {
  from: string;
  to: string;
  amount: number;
  reference: string;
};

export type Action =
  | ({ type: 'transfer' | 'request' } & Movement)
  | { type: 'decide'; write: ApprovalWrite<Decision> }
  | { type: 'freeze'; digits: string; frozen: boolean }
  | { type: 'limit'; digits: string; amount: number }
  | { type: 'purchase'; digits: string; to: string; amount: number };

function payment(
  id: string,
  { from, to, amount, reference }: Movement,
  requester: string,
): Payment {
  const submitted = 'Jun 30, 2027';

  return {
    id,
    type: 'payment',
    subjectId: id,
    subjectVersion: '1',
    revision: 0,
    title: to,
    account: from,
    amount,
    payee: to,
    reference,
    requester,
    submitted,
    description: reference,
    summary: usd(amount) + ' from ' + from,
    decision: null,
    actions: [
      { value: 'approved', label: 'Approve payment', intent: 'approve' },
      { value: 'declined', label: 'Decline', intent: 'reject' },
    ],
    history: [
      {
        actor: requester,
        revision: 0,
        time: submitted,
        label: 'Requested payment',
      },
    ],
  };
}

export function demoBank(): Bank {
  const cards: Card[] = [
    {
      digits: '4829',
      name: 'Operations',
      holder: 'Alex Morgan',
      limit: 500000,
      frozen: false,
      color: 'from-blue-500 via-blue-700 to-indigo-950',
    },
    {
      digits: '1706',
      name: 'Travel',
      holder: 'Sam Rivera',
      limit: 250000,
      frozen: false,
      color: 'from-teal-400 via-teal-700 to-slate-950',
    },
    {
      digits: '9051',
      name: 'Software',
      holder: 'Maya Lin',
      limit: 150000,
      frozen: false,
      color: 'from-violet-400 via-violet-700 to-purple-950',
    },
  ];

  const entries: Entry[] = [];

  const amounts = [
    420000, -86000, 236500, 1540000, -150300, -16800, 284000, -92000, 320000,
    42000, -1367000, -42500, 369000, 251500, -810000, 328000, -72000, 1335000,
    73000, -1074000, -36200, 214800, 480000, -132100, 180000, -1848000, -180000,
    2110000, 422500, 628000,
  ];

  for (const [i, amount] of amounts.entries()) {
    const day = i + 1;
    const incoming = amount > 0;
    const payroll = day === 15;

    const name = incoming
      ? ['Westwood Co.', 'Lumen Works', 'Northstar Labs', 'Harbour Design'][
          day % 4
        ]!
      : vendors[day % 4]!;

    entries.unshift({
      id: 'TX-' + (4100 + day),
      day,
      amount,
      name: payroll ? 'June payroll' : name,
      account: payroll ? 'Payroll' : 'Operating',
      type: incoming ? 'Deposit' : 'Payment',
      reference: 'ACH-' + (7200 + day),
    });
  }

  for (const [day, name, amount, card] of [
    [30, 'Union Coffee', -3420, '4829'],
    [29, 'Cloudhost', -29500, '9051'],
    [28, 'City Rail', -12800, '1706'],
    [26, 'Studio Tools', -138000, '4829'],
    [21, 'Cloudhost', -11900, '9051'],
    [19, 'City Rail', -32000, '1706'],
  ] as const) {
    entries.push({
      id: 'CC-' + day,
      day,
      card,
      name,
      amount,
      account: 'Operating',
      type: 'Card',
      reference: 'Card •••• ' + card,
    });
  }

  return {
    cards,
    entries: entries.sort((a, b) => b.day - a.day),
    payments: [
      payment(
        'PAY-102',
        {
          from: 'Operating',
          to: 'Atlas Supply',
          amount: 486000,
          reference: 'Materials · INV-4821',
        },
        'Sam Rivera',
      ),
      payment(
        'PAY-101',
        {
          from: 'Operating',
          to: 'Vela Creative',
          amount: 172550,
          reference: 'June photography',
        },
        'Maya Lin',
      ),
    ],
  };
}

export function balance(bank: Bank, account?: string, day = 30) {
  const start = accounts.reduce(
    (sum, a) => (!account || a.name === account ? sum + a.opening : sum),
    0,
  );

  return bank.entries.reduce(
    (sum, e) =>
      e.day <= day && (!account || e.account === account)
        ? sum + e.amount
        : sum,
    start,
  );
}

export function spent(bank: Bank, digits: string) {
  return bank.entries.reduce(
    (sum, e) => (e.card === digits ? sum - e.amount : sum),
    0,
  );
}

export function problem(bank: Bank, action: Action): string | undefined {
  if (
    'amount' in action &&
    (!Number.isSafeInteger(action.amount) || action.amount <= 0)
  )
    return 'Enter an amount greater than zero.';

  if (action.type === 'decide') {
    const { write } = action;
    const p = bank.payments.find((item) => item.id === write.approvalId);

    if (
      !p ||
      p.decision ||
      p.revision !== write.expectedRevision ||
      p.subjectVersion !== write.subjectVersion
    )
      return 'Payment already reviewed.';

    if (write.decision === 'approved' && p.amount > balance(bank, p.account))
      return 'Insufficient funds.';

    return;
  }

  if ('digits' in action) {
    const card = bank.cards.find((item) => item.digits === action.digits);
    if (!card) return 'Unknown card.';

    if (action.type === 'limit' && action.amount < spent(bank, card.digits))
      return 'Limit cannot be below June spending.';

    if (action.type === 'purchase') {
      if (card.frozen) return 'This card is frozen.';
      if (!shops.includes(action.to)) return 'Choose a merchant.';

      if (spent(bank, card.digits) + action.amount > card.limit)
        return 'Purchase exceeds the monthly limit.';

      if (action.amount > balance(bank, 'Operating'))
        return 'Insufficient funds in Operating.';
    }

    return;
  }

  if (!accounts.some((a) => a.name === action.from))
    return 'Choose an account.';

  if (action.amount > balance(bank, action.from))
    return 'Amount exceeds the available balance.';

  if (
    action.type === 'transfer' &&
    (action.to === action.from || !accounts.some((a) => a.name === action.to))
  )
    return 'Choose a different destination account.';

  if (action.type === 'request' && !vendors.includes(action.to))
    return 'Select a recipient.';
}

// A single local transition posts every related entry or leaves the ledger unchanged.
export function apply(bank: Bank, action: Action): Bank {
  if (problem(bank, action)) return bank;
  const id = 'TX-' + (5000 + bank.entries.length);

  switch (action.type) {
    case 'freeze':
    case 'limit':
      return {
        ...bank,
        cards: bank.cards.map((card) => {
          if (card.digits !== action.digits) return card;

          return action.type === 'freeze'
            ? { ...card, frozen: action.frozen }
            : { ...card, limit: action.amount };
        }),
      };
    case 'purchase':
      return {
        ...bank,
        entries: [
          {
            id,
            day: 30,
            name: action.to,
            type: 'Card',
            account: 'Operating',
            amount: -action.amount,
            card: action.digits,
            reference: 'Card •••• ' + action.digits,
          },
          ...bank.entries,
        ],
      };
    case 'request':
      return {
        ...bank,
        payments: [
          payment('PAY-' + (101 + bank.payments.length), action, 'Alex Morgan'),
          ...bank.payments,
        ],
      };
    case 'transfer': {
      const shared = {
        day: 30,
        reference: action.reference || id,
        type: 'Transfer' as const,
      };

      return {
        ...bank,
        entries: [
          {
            ...shared,
            id,
            account: action.from,
            name: 'To ' + action.to,
            amount: -action.amount,
          },
          {
            ...shared,
            id: id + '-IN',
            account: action.to,
            name: 'From ' + action.from,
            amount: action.amount,
          },
          ...bank.entries,
        ],
      };
    }
    case 'decide': {
      const { write } = action;
      const item = bank.payments.find((p) => p.id === write.approvalId)!;
      const approved = write.decision === 'approved';
      const label = approved ? 'Approved' : 'Declined';
      const revision = item.revision + 1;
      const entries = bank.entries.slice();

      if (approved)
        entries.unshift({
          id: item.id,
          day: 30,
          account: item.account,
          name: item.payee,
          amount: -item.amount,
          type: 'Payment',
          reference: item.reference,
        });

      return {
        ...bank,
        entries,
        payments: bank.payments.map((p) =>
          p !== item
            ? p
            : {
                ...p,
                decision: write.decision,
                decisionLabel: label,
                revision,
                history: [
                  ...p.history,
                  {
                    actor: 'Jordan Lee',
                    label,
                    revision,
                    time: 'Jun 30, 2027',
                    note: write.note,
                  },
                ],
              },
        ),
      };
    }
  }
}
