import type { AiSearchProps, Condition } from '@kit/filters';

import { owners, titles } from '../kanban-preview/fixtures';
import { condition } from './minimal';

export const dealSuggestions = [
  'Deals over $40k closing this month',
  'Unassigned deals',
  'My deals in negotiation',
];

// Local, deliberately limited grammar. Never send records or prompts off-device.
export function mockDealSearch(
  ownerValue: (name: string) => string | null = (name) => name,
): AiSearchProps['onSearch'] {
  return async ({ prompt, current, signal }) => {
    await new Promise((resolve) => setTimeout(resolve, 450));
    signal.throwIfAborted();
    const rules: Condition[] = [];

    let rest = prompt
      .toLowerCase()
      .replaceAll(',', '')
      .replace(/[?.!]$/, '');

    const refine = /^(only|also|and)\b/.test(rest);

    rest = rest.replace(
      /\b(over|above|greater than|at least|under|below|less than|at most)\s*\$?([\d]+(?:\.\d+)?)\s*(k|m)?\b/,
      (_, op: string, amount: string, unit: string) => {
        const multiplier = () => {
          if (unit === 'k') return 1000;

          if (unit === 'm') return 1000000;

          return 1;
        };

        const value = Number(amount) * multiplier();

        const comparison = () => {
          if (op === 'at least') return 'gte';

          if (op === 'at most') return 'lte';

          if (['under', 'below', 'less than'].includes(op)) return 'lt';

          return 'gt';
        };

        rules.push(condition('amount', comparison(), String(value)));

        return '';
      },
    );

    rest = rest.replace(
      /\b(?:closing|close|expected to close) this (month|quarter)\b/,
      (_, period: string) => {
        rules.push(
          condition(
            'close',
            'during',
            period === 'month' ? 'thisMonth' : 'thisQuarter',
          ),
        );

        return '';
      },
    );

    if (/\b(unassigned|without an owner)\b/.test(rest)) {
      rules.push(condition('owner', 'isNull'));
      rest = rest.replace(/\b(unassigned|without an owner)\b/, '');
    } else if (/\b(my|mine|assigned to me)\b/.test(rest)) {
      const self = ownerValue(owners[0]!);
      if (!self) return null;
      rules.push(condition('owner', 'eq', self));
      rest = rest.replace(/\b(my|mine|assigned to me)\b/, '');
    } else {
      for (const owner of owners) {
        if (rest.includes(owner.toLowerCase())) {
          const id = ownerValue(owner);
          if (!id) return null;
          rules.push(condition('owner', 'eq', id));
          rest = rest.replace(owner.toLowerCase(), '');
          break;
        }
      }
    }

    for (const stage of titles.Pipeline) {
      const pattern = new RegExp('\\b' + stage.toLowerCase() + '\\b');

      if (pattern.test(rest)) {
        rules.push(condition('stage', 'eq', stage));
        rest = rest.replace(pattern, '');
        break;
      }
    }

    if (
      !rules.length ||
      rest
        .replace(
          /\b(only|also|and|show|find|me|all|the|deals?|opportunities|worth|with|in|that|are|those|assigned to|owned by|for|value)\b/g,
          '',
        )
        .trim()
    )
      return null;

    if (refine && current.rules.length)
      return {
        match: 'all',
        rules: [
          ...(current.match === 'all' ? current.rules : [current]),
          ...rules,
        ],
      };

    return { match: 'all', rules };
  };
}
