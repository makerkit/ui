'use client';

import { useState } from 'react';

import { EntityPicker, entityOption } from '@kit/entity-picker';
import { Button } from '@kit/ui/button';

const projects = [
  { id: 'web', label: 'Website redesign' },
  { id: 'app', label: 'Mobile app' },
];

export default function ProjectForm() {
  const [submitted, setSubmitted] = useState('');

  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const id = data.get('projectId');
        if (typeof id === 'string') setSubmitted(id);
      }}
    >
      <EntityPicker
        {...entityOption}
        options={projects}
        name="projectId"
        label="Project"
        placeholder="Choose a project"
        required
        onChange={() => setSubmitted('')}
      />
      <Button type="submit">Save project</Button>
      <output className="text-sm empty:hidden">
        {submitted && 'Submitted project ID · ' + submitted}
      </output>
    </form>
  );
}
