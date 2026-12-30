import { it, expect } from 'vite-plus/test';

import {
  integrationActions,
  filterIntegrations,
  type Integration,
} from '../src/model';
const crm: Integration = {
  id: 'crm',
  version: 3,
  name: 'Atlas',
  description: 'Share contacts',
  permissions: [],
  category: 'CRM',
  status: 'connected',
};

it('requires explicit sync support and removes actions when access changes', () => {
  expect(integrationActions(crm)).toEqual(['disconnect']);

  expect(integrationActions({ ...crm, syncable: true })).toEqual([
    'sync',
    'disconnect',
  ]);

  expect(integrationActions({ ...crm, readOnly: true })).toEqual([]);

  expect(integrationActions({ ...crm, status: 'attention' })).toEqual([
    'reconnect',
    'disconnect',
  ]);

  expect(integrationActions({ ...crm, status: 'available' })).toEqual([
    'connect',
  ]);
});

it('searches only within the chosen connection states', () => {
  const items = [crm, { ...crm, id: 'new', status: 'available' as const }];
  expect(filterIntegrations(items, ' CRM ', 'installed')).toEqual([crm]);
  expect(filterIntegrations(items, 'atlas', 'attention')).toEqual([]);
});

it('narrows actions without enabling sync on an expired or read-only connection', () => {
  const onlySync = () => ['sync'] as const;

  expect(integrationActions({ ...crm, syncable: true }, onlySync)).toEqual([
    'sync',
  ]);

  expect(integrationActions({ ...crm, status: 'attention' }, onlySync)).toEqual(
    [],
  );

  expect(
    integrationActions({ ...crm, readOnly: true, syncable: true }, onlySync),
  ).toEqual([]);
});
