/** Only actions authorized for this reviewer, in display order. */
export interface ApprovalAction<D extends string = string> {
  value: D;
  label: string;
  intent: 'approve' | 'reject' | 'changes';
  /** Defaults to true for rejections and change requests. */
  requireNote?: boolean;
}

export interface ApprovalSnapshot<D extends string = string> {
  id: string;
  type: string;
  subjectId: string;
  subjectVersion: string;
  revision: number;
  decision: D | null;
  actions: ReadonlyArray<ApprovalAction<D>>;
}

export interface ApprovalWrite<D extends string = string> {
  readonly approvalId: string;
  readonly type: string;
  readonly subjectId: string;
  readonly subjectVersion: string;
  readonly expectedRevision: number;
  readonly decision: D;
  /** Idempotency key for this exact decision, including its note. */
  readonly key: string;
  readonly note: string;
}

export type ApprovalOutcome =
  | 'applied'
  | 'duplicate'
  | 'stale'
  | 'forbidden'
  | 'unknown';

export function requiresNote(action: ApprovalAction) {
  return action.requireNote ?? action.intent !== 'approve';
}

export function beginDecision<D extends string>(
  item: ApprovalSnapshot<D>,
  action: ApprovalAction<D>,
  key: string,
): ApprovalWrite<D> {
  return {
    approvalId: item.id,
    type: item.type,
    subjectId: item.subjectId,
    subjectVersion: item.subjectVersion,
    expectedRevision: item.revision,
    decision: action.value,
    key,
    note: '',
  };
}

/** Check decoded JSON against a trusted snapshot. Authorization and replay checks live in the app. */
export function isApprovalWrite<D extends string>(
  value: unknown,
  item: ApprovalSnapshot<D>,
): value is ApprovalWrite<D> {
  if (
    item.decision !== null ||
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value)
  ) {
    return false;
  }

  const write = value as Partial<ApprovalWrite>;

  const matches = item.actions.filter(
    (action) => action.value === write.decision,
  );

  const action = matches[0];

  if (!action || matches.length !== 1) {
    return false;
  }

  return (
    write.approvalId === item.id &&
    write.type === item.type &&
    write.subjectId === item.subjectId &&
    write.subjectVersion === item.subjectVersion &&
    Number.isSafeInteger(write.expectedRevision) &&
    write.expectedRevision === item.revision &&
    item.revision >= 0 &&
    typeof write.key === 'string' &&
    !!write.key.trim() &&
    write.key.length <= 128 &&
    typeof write.note === 'string' &&
    write.note.length <= 2000 &&
    (!requiresNote(action) || !!write.note.trim()) &&
    Object.keys(write).length === 8
  );
}
