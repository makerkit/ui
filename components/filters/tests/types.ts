import { defineFilters } from '../src/model';
type RecordRow = { name: string; amount: number };

defineFilters<RecordRow>([
  { id: 'amount', type: 'number', label: 'Total', operators: ['gt'] },
  { id: 'length', type: 'number', label: 'Length', get: (r) => r.name.length },
]);

defineFilters<RecordRow>([
  // @ts-expect-error currencies do not support date operators
  { id: 'amount', type: 'currency', label: 'Total', operators: ['on'] },
  // @ts-expect-error unknown record fields require an accessor
  { id: 'other', type: 'text', label: 'Unknown' },
]);
