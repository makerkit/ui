import type { CustomFieldExtension, FlowDefinition } from '@kit/forms/model';
export const sku: CustomFieldExtension = {
  id: 'sku',
  version: 1,
  validateConfig: (v) => v === null,
  normalize: ({ value }) =>
    typeof value === 'string' && /^SKU-[0-9]{4}$/.test(value)
      ? { ok: true, value }
      : { ok: false, reason: 'invalid_sku' },
};
export const custom: FlowDefinition = {
  formatVersion: 2,
  steps: [
    {
      id: 'sku',
      fields: [
        {
          type: 'custom',
          extension: 'sku',
          version: 1,
          config: null,
          label: 'Product code',
          id: 'product',
          required: true,
        },
      ],
    },
  ],
};
