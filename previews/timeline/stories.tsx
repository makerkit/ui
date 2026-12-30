'use client';
import type { ComponentType } from 'react';

import { ClaimHistory } from './claim';
import { Dashboard, Months } from './dashboard';
import { Legacy } from './legacy';
import { Workspace } from './workspace';

function story(
  view: string,
  name: string,
  View: ComponentType,
  prompt: string,
) {
  return {
    view,
    name,
    prompt,
    href: '/timeline?view=' + view,
    render: () => {
      return (
        <main className="mx-auto w-full max-w-6xl px-4 pt-6 pb-12 sm:px-8">
          <View />
        </main>
      );
    },
  };
}

const collaboration =
  'Compose @kit/timeline with @kit/editor, @kit/entity-picker, @kit/properties and @kit/filters. Key drafts by record, user, tenant, access revision, audience and target. Reconcile by Composer request ID.';
export default [
  story(
    'deal',
    'Deal history',
    () => <Workspace scenario="deal" />,
    collaboration + ' Connect @kit/kanban changes to the same record.',
  ),
  story(
    'issue',
    'Issue discussion',
    () => <Workspace scenario="issue" />,
    collaboration,
  ),
  story(
    'support',
    'Support ticket',
    () => <Workspace scenario="support" />,
    collaboration + ' Keep internal notes and public replies separate.',
  ),
  story(
    'dashboard',
    'Team activity',
    Dashboard,
    'Use ActivityFeed from @kit/timeline with subject links and a visible limit.',
  ),
  story(
    'months',
    'Monthly activity',
    Months,
    'Use ActivityTimeline with groupBy="month" and groupProps for controlled disclosures. Keep the current month open initially, preserve stable row IDs and prepend authorized earlier pages in server order.',
  ),
  story(
    'legacy',
    'Internal Tools',
    Legacy,
    'Use @kit/timeline and legacyComment from @kit/editor/model for authorized plain text history.',
  ),
  story(
    'claim',
    'Claim history',
    ClaimHistory,
    'Use @kit/timeline ActivityFilters with a locked audit tab, file count and controlled category. Authorize the selected page and counts server-side and remove audit data immediately on revocation.',
  ),
  story(
    'lab',
    'Delivery playground',
    () => <Workspace scenario="lab" />,
    collaboration,
  ),
];
