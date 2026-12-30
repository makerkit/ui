'use client';

import { useState } from 'react';

import { EntityPicker, entityOption } from '@kit/entity-picker';

const reviewers = [
  { id: 'ada', label: 'Ada Lin', disabled: 'On leave' },
  { id: 'sam', label: 'Sam Rivera' },
];

export default function Reviewer() {
  const [id, select] = useState('previous-reviewer');

  return (
    <EntityPicker
      {...entityOption}
      label="Reviewer"
      options={reviewers}
      value={id}
      onChange={select}
      missingLabel={() => 'Unavailable reviewer'}
      required
    />
  );
}
