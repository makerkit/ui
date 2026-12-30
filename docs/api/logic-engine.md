# @kit/logic-engine

Generated with pnpm api-report.

```ts
export * from './model';
export * from './engine';

import { type Field, type Group, type Clock, type Schema } from '@kit/filters/model';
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
export declare const ruleLimit = 50;
/** Validate the complete draft, including disabled rules, against the current catalog. */
export declare function validateLogic(input: unknown, { fields, outcomes }: LogicCatalog): LogicDefinition;
export type RuleStatus = 'selected' | 'overlap' | 'miss' | 'disabled';
export interface LogicDecision {
    outcome: string;
    ruleId: string | null;
    trace: Array<{
        id: string;
        status: RuleStatus;
    }>;
}
/** Compile once per authorized definition and clock. Never dispatch effects. */
export declare function compileLogic<T>(input: unknown, catalog: {
    fields: ReadonlyArray<Field<T>>;
    outcomes: ReadonlyArray<LogicOutcome>;
}, clock: Clock): (record: T) => LogicDecision;

import { type ReactNode } from 'react';
import { type Clock, type Field } from '@kit/filters';
import { type LogicDefinition, type LogicOutcome } from './model';
type Translate = (label: string) => string;
export interface LogicEngineProps<T> {
    translate?: Translate;
    fields: ReadonlyArray<Field<T>>;
    outcomes: ReadonlyArray<LogicOutcome>;
    value: LogicDefinition;
    onChange: (next: LogicDefinition) => void;
    createId?: () => string;
    sample?: {
        record: T;
        clock: Clock;
        controls?: ReactNode;
    };
}
export declare function LogicEngine<T>(props: LogicEngineProps<T>): import("react").JSX.Element;
export {};
```
