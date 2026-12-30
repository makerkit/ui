import {
  compileFilters,
  emptyQuery,
  validateFilters,
  type Field,
  type Group,
  type Clock,
  type Schema,
} from '@kit/filters/model';

export interface LogicRule {
  id: string;
  name: string;
  enabled: boolean;
  when: Group;
  outcome: string;
}

export interface LogicDefinition {
  version: 1;
  rules: Array<LogicRule>;
  fallback: string;
}

export interface LogicOutcome {
  value: string;
  label: string;
}
export interface LogicCatalog {
  fields: ReadonlyArray<Schema>;
  outcomes: ReadonlyArray<LogicOutcome>;
}

export const ruleLimit = 50;

function object(
  input: unknown,
  keys: Array<string>,
): input is Record<string, unknown> {
  return (
    typeof input === 'object' &&
    input !== null &&
    !Array.isArray(input) &&
    Object.keys(input).length === keys.length &&
    keys.every((key) => Object.hasOwn(input, key))
  );
}

function text(value: unknown): value is string {
  return (
    typeof value === 'string' && value.length <= 128 && value.trim().length > 0
  );
}

/** Validate the complete draft, including disabled rules, against the current catalog. */
export function validateLogic(
  input: unknown,
  { fields, outcomes }: LogicCatalog,
): LogicDefinition {
  if (
    !object(input, ['version', 'rules', 'fallback']) ||
    input.version !== 1 ||
    !Array.isArray(input.rules) ||
    input.rules.length > ruleLimit
  ) {
    throw Error('Invalid rule set or too many rules');
  }

  const allowed = new Set(outcomes.map((item) => item.value));

  if (
    allowed.size !== outcomes.length ||
    outcomes.some((item) => !text(item.value) || !text(item.label))
  ) {
    throw Error('Invalid or duplicate outcome');
  }

  function outcome(value: unknown) {
    if (!text(value) || !allowed.has(value)) {
      throw Error('Choose an available outcome');
    }

    return value;
  }

  const ids = new Set<string>();

  const rules = Array.from(input.rules, (rule: unknown, index): LogicRule => {
    try {
      if (
        !object(rule, ['id', 'name', 'enabled', 'when', 'outcome']) ||
        !text(rule.id) ||
        ids.has(rule.id) ||
        typeof rule.enabled !== 'boolean'
      ) {
        throw Error('Invalid or duplicate rule');
      }

      ids.add(rule.id);

      if (!text(rule.name)) {
        throw Error('Enter a rule name');
      }

      const { where } = validateFilters(
        { ...emptyQuery(), where: rule.when },
        fields,
      );

      if (!where.rules.length) {
        throw Error('Add a condition or remove the rule');
      }

      return {
        id: rule.id,
        name: rule.name,
        enabled: rule.enabled,
        when: where,
        outcome: outcome(rule.outcome),
      };
    } catch (error) {
      throw Error(
        'Rule ' +
          (index + 1) +
          ': ' +
          (error instanceof Error ? error.message : 'Invalid rule'),
        { cause: error },
      );
    }
  });

  return { version: 1, rules, fallback: outcome(input.fallback) };
}

export type RuleStatus = 'selected' | 'overlap' | 'miss' | 'disabled';
export interface LogicDecision {
  outcome: string;
  ruleId: string | null;
  trace: Array<{ id: string; status: RuleStatus }>;
}

/** Compile once per authorized definition and clock. Never dispatch effects. */
export function compileLogic<T>(
  input: unknown,
  catalog: {
    fields: ReadonlyArray<Field<T>>;
    outcomes: ReadonlyArray<LogicOutcome>;
  },
  clock: Clock,
) {
  const { rules, fallback } = validateLogic(input, catalog);

  const tests = rules.map((rule) =>
    rule.enabled
      ? compileFilters(
          catalog.fields,
          { ...emptyQuery(), where: rule.when },
          clock,
        )
      : null,
  );

  return (record: T): LogicDecision => {
    const decision: LogicDecision = {
      outcome: fallback,
      ruleId: null,
      trace: [],
    };

    rules.forEach(({ id, outcome }, i) => {
      const test = tests[i];

      let status: RuleStatus = 'disabled';

      if (test) {
        status = decision.ruleId === null ? 'selected' : 'overlap';

        if (!test(record)) {
          status = 'miss';
        }
      }

      if (status === 'selected') {
        decision.outcome = outcome;
        decision.ruleId = id;
      }

      decision.trace.push({ id, status });
    });

    return decision;
  };
}
