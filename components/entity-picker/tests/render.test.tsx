import { renderToStaticMarkup as html } from 'react-dom/server';
import { it, expect } from 'vite-plus/test';

import {
  EntityPicker,
  useEntitySearch,
  EntityMultiPicker,
  EntityGroup,
  AssigneePicker,
  RelatedEntities,
  entityOption,
} from '../src';
const options = [
  { id: 'p1', label: 'Maya' },
  { id: 'p2', label: 'Maya' },
];

const source = {
  ...entityOption,
  options,
  label: 'Owner',
  name: 'owner',
  onChange: () => {},
};

it('submits the controlled ID, even if a name is unavailable', () => {
  const markup = html(
    <EntityPicker {...source} value="removed" defaultValue="p1" readOnly />,
  );

  expect(markup).toContain('value="removed"');
  expect(markup).toContain('Unavailable');
  expect(markup).not.toContain('Maya');
});

it('omits disabled and cleared IDs, and serializes only unique selected IDs in order', () => {
  for (const markup of [
    html(<EntityPicker {...source} value={null} />),
    html(<EntityPicker {...source} disabled value="p1" />),
  ])
    expect(markup).not.toContain('name="owner"');

  const markup = html(
    <EntityMultiPicker {...source} defaultValue={['p2', 'p1', 'p2']} />,
  );

  expect(markup.match(/name="owner"/g)).toHaveLength(2);

  expect(markup.indexOf('value="p2"')).toBeLessThan(
    markup.indexOf('value="p1"'),
  );

  expect(markup).not.toContain('value="Maya"');
});

it('uses authorized initial values without displaying other search options', () => {
  const markup = html(
    <AssigneePicker
      {...source}
      value="retired"
      pending
      initialItems={[{ id: 'retired', label: 'Former member' }]}
    />,
  );

  expect(markup).toContain('Former member');
  expect(markup).toContain('aria-busy="true"');
  expect(markup).not.toContain('Maya');
});

it('shows a partial total and collapses the selected prefix', () => {
  const markup = html(<EntityGroup items={options} total={100} limit={1} />);
  expect(markup).toContain('99 more entities');
  expect(markup.match(/Maya/g)).toHaveLength(1);
});

it('hides mutation controls and duplicate associations in read-only mode', () => {
  const markup = html(
    <RelatedEntities
      {...source}
      items={[...options, ...options]}
      title="Contacts"
      readOnly
      onLink={() => {}}
      onUnlink={() => {}}
    />,
  );

  expect(markup.match(/<li /g)).toHaveLength(2);
  expect(markup).not.toContain('Unlink');
  expect(markup).not.toContain('Link Contacts');
});

it('announces relationship refusal once even when linking remains available', () => {
  const markup = html(
    <RelatedEntities
      {...entityOption}
      options={options}
      items={[]}
      title="Contacts"
      error="Denied by policy"
      onLink={() => {}}
    />,
  );

  expect(markup.match(/Denied by policy/g)).toHaveLength(1);
});

it('matches local aliases and accents before paging without changing labels or remote ranking', () => {
  const parts = Array.from({ length: 70 }, (_, i) => ({
    id: 'A' + i,
    label: i === 69 ? 'Café' : 'Coffee',
  }));

  function Results({ query }: { query: string }) {
    const result = useEntitySearch(
      {
        ...entityOption,
        options: parts,
        matches: (item, search) => {
          const key = search.toLowerCase();

          if (
            item.id.toLowerCase() === key ||
            item.label.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase() ===
              key
          )
            return true;

          return undefined;
        },
      },
      query,
    );

    return (
      <>
        {result.items.length} / {String(result.more)} / {result.items[0]?.label}
      </>
    );
  }

  expect(html(<Results query=" A69 " />)).toBe('1 / false / Café');
  expect(html(<Results query="cafe" />)).toBe('1 / false / Café');
  expect(html(<Results query="cof" />)).toBe('50 / true / Coffee');
  expect(html(<Results query="" />)).toBe('50 / true / Coffee');
});

it('supports host trigger render and per-instance localized placeholders', () => {
  const markup = html(
    <EntityPicker
      {...source}
      triggerRender={<button data-custom="yes" />}
      translate={(label) => (label === 'Select…' ? 'Choisir…' : label)}
    />,
  );

  expect(markup).toContain('data-custom="yes"');
  expect(markup).toContain('aria-label="Owner"');
  expect(markup).toContain('Choisir…');
  expect(html(<EntityPicker {...source} />)).toContain('Select…');
});

it('separates removal from eligibility to add and still respects locks and minimums', () => {
  const inactive = { id: 'a', label: 'Former member', disabled: 'Inactive' };
  const props = { ...source, options: [inactive], value: ['a'] };
  const removable = { ...props, canRemove: () => true };

  expect(html(<EntityMultiPicker {...props} />)).not.toContain(
    'Remove Former member',
  );

  expect(html(<EntityMultiPicker {...removable} />)).toContain(
    'Remove Former member',
  );

  expect(
    html(<EntityMultiPicker {...removable} locked={['a']} />),
  ).not.toContain('Remove Former member');

  expect(html(<EntityMultiPicker {...removable} min={1} />)).toMatch(
    /disabled="" aria-label="Remove Former member"/,
  );

  expect(html(<EntityMultiPicker {...removable} pending />)).toMatch(
    /disabled="" aria-label="Remove Former member"/,
  );

  expect(html(<EntityMultiPicker {...removable} readOnly />)).not.toContain(
    'Remove Former member',
  );
});

it('accepts an empty required controlled value without submitting a sentinel', () => {
  const markup = html(
    <EntityPicker {...source} required value={null} defaultValue="p1" />,
  );

  expect(markup).toContain('required=""');
  expect(markup).not.toContain('name="owner"');
});
