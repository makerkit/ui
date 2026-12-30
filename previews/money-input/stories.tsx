import Example from './index';
import Statement from './statement';
export default [
  {
    name: 'Amounts',
    render: Example,
    prompt:
      'Use MoneyInput from @kit/money-input with controlled integer minor units and an explicit locale. Offer searchable currencies on the invoice, preserve the amount without rounding and validate limits on the server.',
  },
  {
    name: 'Statement adjustment',
    render: Statement,
    prompt:
      'Accept US statement credits in parentheses with @kit/money-input. Keep the original text editable and validate integer cents before recording a charge or credit.',
  },
];
