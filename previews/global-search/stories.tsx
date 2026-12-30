import WorkspaceSearch from './index';
import SupportLookup from './support';
export default [
  {
    name: 'Workspace search',
    render: WorkspaceSearch,
    prompt:
      'Add GlobalSearch from @kit/global-search to the sales workspace. Group companies, people and deals, keep recent records scoped to each authorized user, and offer a View activity action. Open the selected record through the app router.',
  },
  {
    name: 'Support lookup',
    render: SupportLookup,
    prompt:
      'Use GlobalSearch from @kit/global-search to combine complete local guides with remote ticket results. Abort outdated requests, let agents retry failed groups, and reset the scope key on team or permission changes. Reauthorize tickets before opening a reply draft.',
  },
];
