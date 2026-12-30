'use client';

import { useState } from 'react';

import { AssigneePicker, entityOption } from '@kit/entity-picker';

const me = { id: 'alex', label: 'Alex Chen', description: 'You' };
const staff = [me, { id: 'jo', label: 'Jo Ellis', description: 'Support' }];

export default function TicketOwner() {
  const [owner, assign] = useState<string | null>('jo');

  return (
    <AssigneePicker
      {...entityOption}
      label="Ticket owner"
      options={staff}
      eligibleSelf={me}
      value={owner}
      onChange={assign}
      clearable
    />
  );
}
