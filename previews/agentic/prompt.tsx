'use client';

import { ListChecks, ShieldCheck, ListPlus } from 'lucide-react';

import {
  AgentComposer,
  ComposerAttach,
  ComposerAttached,
  ComposerAttachments,
  ComposerBody,
  ComposerInput,
  ComposerSelect,
  ComposerStop,
  ComposerSubmit,
  ComposerToolbar,
  type ComposerSuggestion,
} from '@kit/agentic';

type PromptProps = {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (value: string) => void;
  onStop: () => void;
  history: string[];
  queued: boolean;
  running: boolean;
  waiting: boolean;
  plan: boolean;
  onPlanChange: (value: boolean) => void;
  thorough: boolean;
  onThoroughChange: (value: boolean) => void;
  files: string[];
  onFilesChange: (files: string[]) => void;
  suggestions: ComposerSuggestion[];
};

const modes = [
  {
    value: 'build',
    label: 'Build',
    icon: <ShieldCheck aria-hidden className="size-4 shrink-0" />,
  },
  {
    value: 'plan',
    label: 'Plan',
    icon: <ListChecks aria-hidden className="size-4 shrink-0" />,
  },
];

const efforts = [
  { value: 'fast', label: 'Fast' },
  { value: 'thorough', label: 'Thorough' },
];

export default function Prompt({
  value,
  onChange,
  onSubmit,
  onStop,
  history,
  running,
  queued,
  waiting,
  plan,
  onPlanChange,
  thorough,
  onThoroughChange,
  files,
  onFilesChange,
  suggestions,
}: PromptProps) {
  const pending = running || waiting;
  const queue = pending || queued;

  const available = suggestions
    .filter((option) => option.trigger === '@')
    .map((option) => ({
      id: option.value ?? option.label,
      label: option.label,
      disabled: !!option.disabled,
    }));

  return (
    <AgentComposer
      value={value}
      onChange={onChange}
      onSubmit={onSubmit}
      allowEmpty={files.length > 0}
      history={history}
      suggestions={suggestions}
      className="@container/composer"
    >
      <ComposerAttachments
        value={files}
        onChange={onFilesChange}
        items={available}
      >
        <ComposerBody>
          <ComposerAttached />
          <ComposerInput
            label="Coding prompt"
            placeholder={
              queue
                ? 'Queue a follow-up…'
                : 'Work with Relay · / commands · @ files'
            }
            className="px-2.5 pb-3 text-[15px] leading-[1.45] md:text-[15px]"
          />
        </ComposerBody>
        <ComposerToolbar className="gap-0.5">
          <ComposerAttach />
          <ComposerSelect
            label="Mode"
            disabled={pending}
            value={plan ? 'plan' : 'build'}
            onChange={(mode) => onPlanChange(mode === 'plan')}
            items={modes}
            renderValue={(option) => (
              <>
                {option.icon}
                <span className="hidden @[21rem]/composer:inline">
                  {option.value === 'build' ? 'Ask before edits' : option.label}
                </span>
                <span className="@[21rem]/composer:hidden">{option.label}</span>
              </>
            )}
          />
          <div className="ms-auto flex items-center gap-1.5">
            <ComposerSelect
              label="Effort"
              disabled={pending}
              value={thorough ? 'thorough' : 'fast'}
              items={efforts}
              onChange={(effort) => onThoroughChange(effort === 'thorough')}
            />
            {queue && (value.trim() || files.length > 0 || !pending) && (
              <ComposerSubmit label="Queue message" className="size-8 p-0">
                <ListPlus />
              </ComposerSubmit>
            )}
            {pending && <ComposerStop onClick={onStop} />}
            {!queue && <ComposerSubmit />}
          </div>
        </ComposerToolbar>
      </ComposerAttachments>
    </AgentComposer>
  );
}
