import AccessExceptions from './access';
import RefundRequests from './index';

export default [
  {
    name: 'Refund requests',
    render: RefundRequests,
    prompt:
      'Use ApprovalQueue from @kit/approvals with @kit/data-table and @kit/properties to review refunds. Load authorized snapshots, support approve, reject and request changes, and use @makerkit/approvals on the server. Recheck permissions and revision and enqueue the refund only for an applied approval in the same transaction.',
  },
  {
    name: 'Access exceptions',
    render: AccessExceptions,
    prompt:
      'Use ApprovalReview from @kit/approvals with @kit/properties for before and after values. Link the review from an @kit/data-table access queue. Recheck the current reviewer and subject version server-side. Reconcile uncertain decisions with the same key and refresh on assignment conflicts.',
  },
];
