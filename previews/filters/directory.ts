import { defineFilters } from '@kit/filters/model';

import type { Account } from '../data-table-preview/accounts';
import { people } from './people';
export type DirectoryRow = Account & {
  country: string;
  owner: string | null;
  expires: string | null;
};
const options = (names: string[]) =>
  names.map((value) => ({ label: value, value }));
export const accountFields = defineFilters<DirectoryRow>([
  { id: 'name', label: 'Customer', type: 'text' },
  {
    id: 'plan',
    label: 'Plan',
    type: 'select',
    options: options(['Business', 'Scale', 'Team', 'Starter']),
    frequent: true,
  },
  {
    id: 'status',
    label: 'Account status',
    type: 'status',
    options: options(['Protected', 'Trial', 'Active']),
    frequent: true,
  },
  {
    id: 'owner',
    label: 'Account owner',
    type: 'relation',
    frequent: true,
    ...people,
  },
  { id: 'revenue', label: 'Monthly revenue', type: 'currency' },
  { id: 'seats', label: 'Seats', type: 'number' },
  {
    id: 'country',
    label: 'Country',
    type: 'select',
    options: options(['Canada', 'Italy', 'Singapore', 'UK', 'USA']),
  },
  { id: 'created', label: 'Created date', type: 'date' },
  { id: 'last', label: 'Last active date', type: 'date' },
  { id: 'expires', label: 'Trial ends', type: 'date' },
]);
export const directoryLimits = {
  sortKeys: [...accountFields.map((f) => f.id), 'workspace', 'email'],
  conditions: 12,
};
export type Result = {
  rows: DirectoryRow[];
  total: number;
  eligible: number;
  affected: number;
};
