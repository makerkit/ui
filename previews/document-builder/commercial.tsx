'use client';
import { useState } from 'react';

import {
  DocumentBuilder,
  type DocumentDraft,
  type BlockDefinition,
  type CustomBlock,
} from '@kit/document-builder';
import { defineMergeField } from '@kit/document-builder/model';
import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';

type Pricing = CustomBlock & { type: 'pricing'; days: number; rate: number };
type Signature = CustomBlock & { type: 'signature'; signer: string };
type Section = Pricing | Signature;

const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

const registry: BlockDefinition<Section>[] = [
  {
    type: 'pricing',
    label: 'Pricing',
    create: (id) => ({
      id,
      kind: 'custom',
      type: 'pricing',
      days: 4,
      rate: 850,
    }),
    edit: (block, change) =>
      block.type === 'pricing' && (
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm">
            Days
            <Input
              type="number"
              min="0"
              max="365"
              value={block.days}
              onChange={(e) => {
                if (e.target.validity.valid)
                  change({ ...block, days: Number(e.target.value) });
              }}
            />
          </label>
          <label className="text-sm">
            Daily rate (USD)
            <Input
              type="number"
              min="0"
              max="100000"
              value={block.rate}
              onChange={(e) => {
                if (e.target.validity.valid)
                  change({ ...block, rate: Number(e.target.value) });
              }}
            />
          </label>
          <p className="col-span-2 text-end font-semibold tabular-nums">
            {money.format(block.days * block.rate)}
          </p>
        </div>
      ),
    render: (block) =>
      block.type === 'pricing' && (
        <table className="w-full text-left text-sm tabular-nums">
          <thead>
            <tr>
              <th>Days</th>
              <th>Daily rate</th>
              <th className="text-right">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-t">
              <td>{block.days}</td>
              <td>{money.format(block.rate)}</td>
              <td className="text-right font-semibold">
                {money.format(block.days * block.rate)}
              </td>
            </tr>
          </tbody>
        </table>
      ),
  },
  {
    type: 'signature',
    label: 'Signature',
    create: (id) => ({ id, kind: 'custom', type: 'signature', signer: '' }),
    edit: (block, change) =>
      block.type === 'signature' && (
        <label className="text-sm">
          Signer
          <Input
            value={block.signer}
            onChange={(e) => change({ ...block, signer: e.target.value })}
          />
        </label>
      ),
    render: (block) =>
      block.type === 'signature' && (
        <div className="mt-12 border-t pt-2 text-sm">
          {block.signer || 'Authorized signer'} · Signature
        </div>
      ),
  },
];

const initial: DocumentDraft<Section> = {
  title: 'Design sprint for {{client-name}}',
  blocks: [
    {
      id: 'brief',
      kind: 'paragraph',
      text: 'Delivery by {{deadline}}. Includes research, prototyping and a handoff session.',
    },
    { id: 'estimate', kind: 'custom', type: 'pricing', days: 5, rate: 850 },
    {
      id: 'legal',
      kind: 'quote',
      text: 'Payment is due within 30 days of invoice. Changes require written approval.',
    },
    {
      id: 'approval',
      kind: 'custom',
      type: 'signature',
      signer: 'Ana Martins',
    },
  ],
};
export default function Commercial() {
  const [draft, setDraft] = useState(initial);
  const [brand, choose] = useState(true);

  return (
    <div className="mx-auto max-w-4xl p-4">
      <DocumentBuilder<Section>
        value={draft}
        onChange={setDraft}
        registry={registry}
        className="[&_[data-slot=document-preview]]:rounded-none"
        fields={[
          defineMergeField({
            key: 'client-name',
            label: 'Client',
            value: 'Northstar',
            format: (name) => name,
          }),
          defineMergeField({
            key: 'deadline',
            label: 'Due date',
            value: new Date('2027-05-10T12:00:00Z'),
            format: (date) =>
              date.toLocaleDateString('en-US', {
                dateStyle: 'long',
                timeZone: 'UTC',
              }),
          }),
        ]}
        policy={(block, action) =>
          block.id !== 'legal' &&
          !(
            action === 'duplicate' &&
            block.kind === 'custom' &&
            block.type === 'signature'
          )
        }
        canInsert={(type, doc) =>
          type !== 'signature' ||
          !doc.blocks.some((b) => b.kind === 'custom' && b.type === 'signature')
        }
        renderInspector={({ block }) =>
          block.id === 'legal' && (
            <small className="text-muted-foreground">Locked by Legal</small>
          )
        }
        renderToolbar={({ controls, insertions }) => (
          <>
            <strong>Commercial proposal</strong>
            {insertions
              .filter((choice) => choice.type === 'pricing')
              .map((choice) => (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  key={choice.type}
                  onClick={choice.insert}
                >
                  Add estimate
                </Button>
              ))}
            {controls}
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-pressed={brand}
              onClick={() => choose(!brand)}
            >
              Letterhead
            </Button>
          </>
        )}
        renderLayout={(content) =>
          brand ? (
            <div className="space-y-6">
              <header className="border-b-4 border-indigo-500 pb-3 text-sm font-bold tracking-widest">
                FIELDWORK / STUDIO
              </header>
              {content}
              <footer className="text-muted-foreground border-t pt-3 text-xs">
                Confidential · Client copy
              </footer>
            </div>
          ) : undefined
        }
      />
    </div>
  );
}
