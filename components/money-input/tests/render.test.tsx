import { renderToStaticMarkup } from 'react-dom/server';
import { it, expect } from 'vite-plus/test';

import { MoneyInput } from '../src';

it('composes a single control without replacing validation or the canonical form value', () => {
  const props = {
    currency: 'EUR',
    locale: 'de-DE',
    value: 1245,
    name: 'total',
    label: 'Gesamt',
    onValueChange: () => {},
  };

  const plain = renderToStaticMarkup(<MoneyInput {...props} />);

  expect(
    renderToStaticMarkup(
      <MoneyInput
        {...props}
        renderControl={() => undefined}
        formatDisplay={() => undefined}
      />,
    ),
  ).toBe(plain);

  const html = renderToStaticMarkup(
    <MoneyInput
      {...props}
      error="Überprüfen"
      formatDisplay={(label) => label + ' / Person'}
      renderControl={({ input, invalid }) => (
        <section data-invalid={invalid}>{input}</section>
      )}
    />,
  );

  expect(html).toContain('data-invalid="true"');
  expect(html).toContain(' / Person');
  expect(html).toContain('role="alert"');
  expect(html.match(/<input /g)).toHaveLength(2);
  expect(html).toMatch(/type="hidden"[^>]*disabled=""[^>]*value="1245"/);
});

it('enables currency requests independently from immediate changes and keeps invalid stored text blocked', () => {
  const props = {
    currency: 'USD',
    value: null,
    label: 'Prix',
    name: 'amount',
    onValueChange: () => {},
    translate: (label: string) =>
      label === '{label} currency, {currency}'
        ? 'Devise {currency} pour {label}'
        : label,
  };

  const fixed = renderToStaticMarkup(<MoneyInput {...props} />);
  expect(fixed).not.toContain('<button');

  const editable = renderToStaticMarkup(
    <MoneyInput {...props} onCurrencyChangeRequest={() => {}} />,
  );

  expect(editable).toContain('aria-label="Devise USD pour Prix"');
  expect(editable).toContain('data-slot="money-input"');
  expect(editable).not.toContain('disabled=""');

  const invalid = renderToStaticMarkup(
    <MoneyInput
      {...props}
      invalidText="19.999"
      error="Précision"
      onCurrencyChangeRequest={() => {}}
    />,
  );

  expect(invalid).toContain('19.999');
  expect(invalid).toMatch(/<button[^>]*disabled/);
  expect(invalid).toMatch(/<input[^>]*type="hidden"[^>]*disabled/);
});
