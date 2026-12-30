import Accounts from './accounts';
import Enterprise from './enterprise';
import Example from './index';
export default [
  {
    name: 'Workspace apps',
    render: Example,
    prompt:
      'Use IntegrationCenter from @kit/integration-center. Keep credentials, redirects and token exchange on the server. Reauthorize each action against the workspace, actor and expected version. Deduplicate request IDs, refetch uncertain writes and return updated items before resolving the action. Reset the component key on access changes.',
  },
  {
    name: 'Enterprise marketplace',
    render: Enterprise,
    prompt:
      'Build a workspace marketplace using IntegrationCenter from @kit/integration-center. Limit operators to syncing CRM data, expose a scoped connection test, and render provider settings and logs. Reauthorize all actions and reconcile retries by request ID.',
  },
  {
    name: 'Shared mailboxes',
    render: Accounts,
    prompt:
      'Use IntegrationCenter from @kit/integration-center with stable connection IDs for shared mailboxes. Replace results on access changes and reauthorize against the captured version before every write.',
  },
];
