import Sales from './index';
import Traffic from './sources';
import Support from './support';
export default [
  {
    name: 'Sales workspace',
    render: Sales,
    prompt:
      'Use CustomDashboard from @kit/custom-dashboard to arrange sales totals, a configurable chart and channels. Validate widget settings against an authorized catalog and check the dashboard revision on save.',
  },
  {
    name: 'Support shift',
    render: Support,
    prompt:
      'Build a shared support dashboard with @kit/custom-dashboard. Preserve the draft on conflicts, reconcile uncertain saves by request ID and scope snapshots to the team and actor.',
  },
  {
    name: 'Traffic sources',
    render: Traffic,
    prompt:
      'Use CustomDashboard from @kit/custom-dashboard with a remote source picker in renderSettings. Discard stale replies when the widget changes. Verify the catalog, permissions and revision before saving.',
  },
];
