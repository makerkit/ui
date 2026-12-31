const original = [
  'export function total(cart: Line[]) {',
  '  return cart.reduce((sum, item) =>',
  '    sum + item.price, 0);',
  '}',
  '',
].join('\n');

export const projects = [
  {
    project: 'storefront',
    branch: 'fix/cart-total',
    path: 'src/cart.ts',
    spec: 'tests/cart.test.ts',
    before: original,
    after: original.replace('item.price', 'item.price * item.qty'),
    test: 'expect(total([{ price: 12, qty: 3 }])).toBe(36);',
    command: 'pnpm test cart',
    failure: 'Expected 36, received 12',
    check: 'counts every unit',
    diagnosis:
      'Three units at $12 ring up as $12. The reducer adds each price once, ignoring quantity.',
    plan: 'Multiply each price by its quantity before adding it to the total.',
    task: 'Fix the cart total for multiple units.',
  },
  {
    project: 'docs-site',
    branch: 'fix/docs-link',
    path: 'guide.md',
    spec: 'links.test.ts',
    before: '# Quick start\n\n[Install](/setup)\n',
    after: '# Quick start\n\n[Install](/install)\n',
    test: "expect(links).toContain('/install');",
    command: 'pnpm test links',
    failure: 'Missing /install',
    check: 'links to the installation page',
    diagnosis:
      'The setup page moved to /install. The guide still sends readers to /setup.',
    plan: 'Point the guide at /install and keep the label.',
    task: 'Fix the broken installation link.',
  },
  {
    project: 'billing',
    branch: 'fix/rounding',
    path: 'src/amount.ts',
    spec: 'amount.test.ts',
    before:
      'export function cents(value: number) {\n  return Math.floor(value * 100);\n}\n',
    after:
      'export function cents(value: number) {\n  return Math.round(value * 100);\n}\n',
    test: 'expect(cents(3.249)).toBe(325);',
    command: 'pnpm test amount',
    failure: 'Expected 325, received 324',
    check: 'rounds to the nearest cent',
    diagnosis:
      'The converter always rounds down. For 3.249, the nearest cent is 325.',
    plan: 'Use nearest-integer rounding for the sample amount.',
    task: 'Fix rounding in the amount converter.',
  },
];
