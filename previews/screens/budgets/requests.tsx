import type { ApprovalItem } from '@kit/approvals';
import { defineProperties } from '@kit/properties';

type Budget = { limit: number };

export type Request = ApprovalItem<Budget, 'approved' | 'declined'> & {
  increase: number;
};

const fields = defineProperties<Budget>()({
  limit: {
    label: 'Quarterly budget',
    type: 'currency',
    currency: 'USD',
    units: 'major',
  },
});

export function request(
  id: string,
  title: string,
  requester: string,
  limit: number,
  increase: number,
  description: string,
  approved = false,
): Request {
  return {
    id,
    subjectId: id,
    subjectVersion: 'v1',
    type: 'budget',
    revision: approved ? 1 : 0,
    decision: approved ? 'approved' : null,
    ...(approved && { decisionLabel: 'Approved' }),
    title,
    requester,
    increase,
    description,
    submitted: 'This week',
    actions: [
      { value: 'approved', label: 'Approve', intent: 'approve' },
      { value: 'declined', label: 'Decline', intent: 'reject' },
    ],
    changes: { fields, before: { limit }, after: { limit: limit + increase } },
    history: [
      {
        revision: 0,
        actor: requester,
        label: 'requested a budget increase',
        time: 'This week',
      },
      ...(approved
        ? [
            {
              revision: 1,
              actor: 'Alex Chen',
              label: 'Approved',
              time: 'Yesterday',
            },
          ]
        : []),
    ],
  };
}

export const initial = [
  request(
    'FIN-204',
    'Cloud infrastructure',
    'Lena Ortiz',
    32000,
    8500,
    'Add two production regions for the European launch. The estimate includes storage and network traffic through quarter end.',
  ),
  request(
    'FIN-203',
    'Research incentives',
    'Aria Shah',
    4000,
    1200,
    'Recruit 24 participants for interviews about the new onboarding flow.',
  ),
  request(
    'FIN-202',
    'Studio equipment',
    'Eli Woods',
    7500,
    3200,
    'Replace the lighting kit and add a second camera for live workshops.',
  ),
  request(
    'FIN-201',
    'Partner events',
    'Noah Kim',
    20000,
    6000,
    'Cover venue hire for two additional partner meetups in London.',
  ),
  request(
    'FIN-200',
    'Customer training',
    'Anna Park',
    8000,
    2400,
    'Book a trainer for two on-site onboarding sessions.',
  ),
  request(
    'FIN-199',
    'Localization',
    'Mia Liu',
    9500,
    1750,
    'Translate the billing portal and invoices into Italian.',
  ),
  request(
    'FIN-198',
    'Product analytics',
    'Ben Cruz',
    14000,
    4200,
    'Increase the monthly event allowance for the mobile launch.',
    true,
  ),
  request(
    'FIN-197',
    'Recruiting',
    'Lou Ellis',
    5500,
    950,
    'Add two job board listings for the engineering team.',
    true,
  ),
];
