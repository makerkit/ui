'use client';

import { useState } from 'react';

import {
  AgentComposer,
  ComposerInput,
  ComposerAttachments,
  ComposerBody,
  ComposerAttached,
  ComposerToolbar,
  ComposerAttach,
  ComposerSelect,
  ComposerSubmit,
  Transcript,
  useAgentComposer,
  useComposerAttachments,
} from '@kit/agentic';

const files = [
  { id: 'reviews', label: 'Reviews.csv' },
  { id: 'plan', label: 'Launch plan.md' },
  { id: 'notes', label: 'Interviews.md' },
];

const models = [
  { value: 'quick', label: 'Quick draft' },
  { value: 'deep', label: 'Deep research' },
];

function DraftSummary() {
  const { value } = useAgentComposer();
  const { selected } = useComposerAttachments();
  const words = value.match(/\S+/g)?.length ?? 0;

  return (
    <p className="text-muted-foreground px-2 text-xs">
      {words} {words === 1 ? 'word' : 'words'} · {selected.size} of 2 sources
    </p>
  );
}

export default function Compose() {
  const [prompt, edit] = useState('Summarize feedback from the last release');
  const [selected, attach] = useState(['reviews']);
  const [model, choose] = useState('quick');

  const [requests, preview] = useState<
    { id: string; model: string; prompt: string; sources: string[] }[]
  >([]);

  return (
    <div className="mx-auto grid w-full max-w-xl gap-4 p-4">
      <div>
        <h3 className="font-medium">Research brief</h3>
        <p className="text-muted-foreground mt-1 text-sm">
          Choose up to two sources. Preview the request before connecting a
          provider.
        </p>
      </div>
      <AgentComposer
        value={prompt}
        onChange={edit}
        history={requests.map((item) => item.prompt)}
        onSubmit={(text) => {
          const item = {
            id: crypto.randomUUID(),
            model,
            prompt: text,
            sources: selected,
          };

          preview((items) => [...items, item]);
          edit('');
        }}
        suggestions={[
          { id: 'compare', trigger: '/', label: 'compare' },
          { id: 'summarize', trigger: '/', label: 'summarize' },
        ]}
      >
        <ComposerAttachments
          items={files}
          value={selected}
          onChange={attach}
          maxItems={2}
        >
          <ComposerBody>
            <ComposerAttached />
            <ComposerInput
              label="Research prompt"
              placeholder="Describe the research or type /"
            />
            <DraftSummary />
          </ComposerBody>
          <ComposerToolbar>
            <ComposerAttach />
            <ComposerSelect
              label="Model"
              items={models}
              value={model}
              onChange={choose}
            />
            <div className="ms-auto">
              <ComposerSubmit>Preview</ComposerSubmit>
            </div>
          </ComposerToolbar>
        </ComposerAttachments>
      </AgentComposer>
      {requests.length > 0 && (
        <Transcript
          label="Request preview"
          className="h-48"
          contentClassName="space-y-2"
        >
          {requests.map(({ id, ...request }) => (
            <pre
              key={id}
              className="bg-muted rounded-xl p-4 text-xs wrap-anywhere whitespace-pre-wrap"
            >
              {JSON.stringify(request, null, 2)}
            </pre>
          ))}
        </Transcript>
      )}
    </div>
  );
}
