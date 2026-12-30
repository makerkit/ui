import { MoneyInput, moneyFormat } from '@kit/money-input';

// The pipeline stores whole USD. Keep cents in the draft until its validator accepts the edit.
const dollars = moneyFormat('USD');
export function renderDealAmount(
  draft: string,
  change: (draft: string) => void,
) {
  return (
    <MoneyInput
      label="Deal value"
      currency="USD"
      autoFocus
      required
      value={dollars.parse(draft)}
      onValueChange={(minor) =>
        change(minor === null ? '' : dollars.edit(minor).replace(/\.00$/, ''))
      }
    />
  );
}
