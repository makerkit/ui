'use client';

import { useState } from 'react';

import { EntityMultiPicker, entityOption } from '@kit/entity-picker';

const people = [
  { id: 'ada', label: 'Ada Lin' },
  { id: 'jo', label: 'Jo Ellis' },
  { id: 'alex', label: 'Alex Chen' },
];

export default function Participants() {
  const [ids, setIds] = useState(['ada']);

  return (
    <EntityMultiPicker
      {...entityOption}
      label="Participants"
      placeholder="Add participants"
      options={people}
      value={ids}
      onChange={setIds}
      confirm
    />
  );
}
