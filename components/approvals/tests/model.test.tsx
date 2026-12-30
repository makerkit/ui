import { renderToStaticMarkup } from 'react-dom/server';
import { it, expect } from 'vite-plus/test';

import { ApprovalReview, type ApprovalItem } from '../src';
import { beginDecision, isApprovalWrite, requiresNote } from '../src/model';

const grant = {
  value: 'granted',
  label: 'Grant permission',
  intent: 'approve',
} as const;

const more = {
  value: 'needs_context',
  label: 'Provide details',
  intent: 'changes',
} as const;

type Access = ApprovalItem<{ role: string }, 'granted' | 'needs_context'>;

const item: Access = {
  id: 'a',
  type: 'access',
  subjectId: 's',
  subjectVersion: 'v1',
  revision: 0,
  decision: null,
  actions: [grant, more],
  title: 'Audit export',
  requester: 'Alice',
  submitted: 'Yesterday',
  history: [],
  changes: {
    fields: { role: { type: 'text', label: 'Role' } },
    before: { role: 'Viewer' },
    after: { role: 'Auditor' },
  },
};

it('pins the approval, subject version and revision and sends no actor or raw data', () => {
  const write = beginDecision(item, grant, 'retry-key');

  expect(write).toEqual({
    approvalId: 'a',
    type: 'access',
    subjectId: 's',
    subjectVersion: 'v1',
    expectedRevision: 0,
    key: 'retry-key',
    decision: 'granted',
    note: '',
  });

  expect(isApprovalWrite(write, item)).toBe(true);

  for (const patch of [
    { revision: 1 },
    { subjectVersion: 'v2' },
    { subjectId: 'another' },
    { type: 'another' },
    { id: 'another' },
    { decision: 'granted' as const },
    { actions: [] },
    { actions: [grant, grant] },
  ]) {
    expect(isApprovalWrite(write, { ...item, ...patch })).toBe(false);
  }
});

it('rejects malformed intents, unknown keys and invalid notes', () => {
  const write = beginDecision(item, more, 'k');

  for (const invalid of [
    undefined,
    null,
    [],
    write,
    { ...write, note: '  ' },
    { ...write, note: 'x'.repeat(2001) },
    { ...write, note: 'ok', actorId: 'admin' },
    { ...write, note: 'ok', decision: 'approved' },
    { ...write, note: 'ok', key: '' },
  ])
    expect(isApprovalWrite(invalid, item)).toBe(false);

  expect(isApprovalWrite({ ...write, note: 'Check this first' }, item)).toBe(
    true,
  );

  expect(requiresNote({ ...grant, requireNote: true })).toBe(true);
  expect(requiresNote({ ...more, requireNote: false })).toBe(false);
  expect(requiresNote({ ...more, intent: 'reject' })).toBe(true);
});

it('shows the authorized comparison and context while respecting read-only and final states', () => {
  const props = {
    scopeKey: 'tenant:user:v1',
    item,
    renderContext: () => <p>Security review</p>,
  };

  const readOnly = renderToStaticMarkup(<ApprovalReview {...props} />);
  expect(readOnly).toContain('Security review');
  expect(readOnly).toContain('Viewer');
  expect(readOnly).toContain('Auditor');
  expect(readOnly).not.toContain('Grant permission');

  const render = (value: Access) =>
    renderToStaticMarkup(
      <ApprovalReview
        {...props}
        item={value}
        onDecide={async () => 'applied'}
      />,
    );

  expect(render(item)).toContain('Grant permission');

  expect(render({ ...item, decision: 'granted' })).not.toContain(
    'Grant permission',
  );

  expect(
    render({ ...item, actions: [], readOnlyReason: 'Reassigned' }),
  ).toContain('Reassigned');
});
