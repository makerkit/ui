import type {
  FormSession,
  FormSessionOptions,
  FormRenderField,
} from '@makerkit/forms-client';
import { createFormSession } from '@makerkit/forms-client';
import {
  formatIssue,
  type AnswerValue,
  type Issue,
  type IssueMessages,
} from '@makerkit/forms-core';
import {
  createCustomFields,
  surveyFields,
  evaluateFinalResult,
  evaluateProgress,
  projectRespondentDefinition,
  type Definition,
  type CustomFields,
  type Answers,
  type ContextValues,
} from '@makerkit/forms-core';
import type { ReactNode } from 'react';
export {
  isFormattedValue,
  normalizeDecimal,
  isRecord,
  isWellFormedText,
  isLookupId,
  isFieldId,
  isScalarAnswer,
  parseSelection,
  parseLookupIds,
  createCustomFields,
  parseCustomAnswer,
  defineFieldRule,
  projectHiddenFields,
  validateContext,
  readHiddenFields,
  requiresServerContext,
  isRepeatItemId,
  parseRepeatItems,
  parseRepeatEdits,
  getRepeatItemFields,
  projectRespondentDefinition,
  validateDefinition,
  moveDefinitionStep,
  moveDefinitionLayoutNode,
  moveDefinitionField,
  inspectDefinitionDependencies,
  removeDefinitionNode,
  copyDefinitionStep,
  compareDefinitions,
  renameDefinitionId,
  listAttachmentReferences,
  lookupParameters,
  listLookupReferences,
  defineForm,
  formatIssue,
  listFields,
  validateCheckpointAnswers,
  validateAnswers,
  validateFinalAnswers,
  evaluateFinalResult,
  evaluatePrivateScores,
  evaluateProgress,
  applyStudioCommands,
  createDraftPlanner,
  checkBodyLimit,
  createFormsLimits,
  analyzeDefinition,
  exportFormTemplate,
  importFormTemplate,
  exportAnswerSchema,
  parseFormPrefill,
  compileFormText,
  collectFormMessages,
  localizeForm,
  MAX_FIELDS,
  MAX_TEXT_LENGTH,
  CustomFieldConfigurationError,
  MAX_CONTEXT_FIELDS,
  MAX_REPEAT_ITEMS,
  MAX_ANSWER_SLOTS,
  MAX_REPEAT_NODES,
  MAX_REPEAT_DEPTH,
  InvalidFormDefinitionError,
  FORMS_LIMITS,
  DEFAULT_MAX_BODY_BYTES,
  InvalidFormsLimitError,
  domainFields,
  surveyFields,
  questions,
  type AnswerCheck,
  type AnswerEvaluationOptions,
  type AnswerFor,
  type AnswerSchema,
  type AnswerValue,
  type Answers,
  type AnswersFor,
  type AttachmentField,
  type AttachmentReference,
  type BooleanField,
  type Branch,
  type BranchTrace,
  type CalculatedDecimalField,
  type CalculatedField,
  type CheckTrace,
  type Checked,
  type CheckpointAnswers,
  type CheckpointEvaluation,
  type ChoiceField,
  type ChoiceOption,
  type ChronologicalField,
  type Condition,
  type ConditionReference,
  type ConditionalChoiceOption,
  type ContextField,
  type ContextFor,
  type ContextValues,
  type CopiedDefinitionStep,
  type CopyDefinitionStepOptions,
  type CustomAnswer,
  type CustomField,
  type CustomFieldExtension,
  type CustomFields,
  type DecimalField,
  type DecimalFormat,
  type DecimalFormula,
  type DecimalRounding,
  type Definition,
  type DefinitionAnalysis,
  type DefinitionAnalysisOptions,
  type DefinitionChange,
  type DefinitionDependency,
  type DefinitionMetrics,
  type DefinitionNodeKind,
  type DefinitionNodeLocation,
  type DefinitionWarning,
  type DraftPlan,
  type Field,
  type FieldAnswer,
  type FieldPredicate,
  type FieldType,
  type FinalAnswers,
  type FinalEvaluation,
  type FlatDefinition,
  type FlowDefinition,
  type FlowField,
  type FormMessages,
  type FormTemplate,
  type FormText,
  type FormTextPart,
  type FormTextValues,
  type FormattedField,
  type FormsLimits,
  type Formula,
  type Issue,
  type IssueMessages,
  type JsonValue,
  type LayoutNode,
  type LimitViolation,
  type LookupBinding,
  type LookupField,
  type LookupReference,
  type LookupSource,
  type MoveDefinitionFieldOptions,
  type MoveDefinitionLayoutNodeOptions,
  type MoveDefinitionStepOptions,
  type MultiChoiceField,
  type MultiLookupField,
  type NumberField,
  type Outcome,
  type PrivateOutcomeRule,
  type PrivateScores,
  type Progress,
  type ProgressOptions,
  type ProgressStep,
  type RatingField,
  type RemoveDefinitionNodeResult,
  type RenamedDefinition,
  type RepeatChildField,
  type RepeatCount,
  type RepeatField,
  type RepeatItem,
  type RepeatItemProgress,
  type RepeatStatistic,
  type RepeatSum,
  type RepeatUniqueKey,
  type ScalarAnswer,
  type ScalarAnswers,
  type Score,
  type SpendAnswerBudget,
  type Step,
  type StepCheck,
  type StudioCommand,
  type StudioFieldAddress,
  type StudioFieldScope,
  type TextField,
  type UnknownFieldReference,
  type UnresolvedBranch,
  type UnresolvedConditionInput,
  type WritableFieldIdFor,
} from '@makerkit/forms-core';
export {
  answerToken,
  plainLabel,
  recalled,
  recallParts,
  type RecallPart,
} from './labels';
export {
  createFormSession,
  createFetchFormTransport,
  createFetchCollectorClient,
  createFormJourney,
  startFormAutosave,
  inspectFormAnswers,
  projectFormStep,
  type FormSession,
  type FormTransport,
  type FormSessionOptions,
  type FormRenderField,
} from '@makerkit/forms-client';
export const surveyExtensions = createCustomFields(surveyFields);
export type Publication = NonNullable<FormSessionOptions['publication']>;
export type UploadAdapter = {
  accept?: string;
  maxBytes?: number;
  upload: (
    file: File,
    signal: AbortSignal,
    progress: (percent: number) => void,
  ) => Promise<string>;
  display?: (id: string) => ReactNode;
};
export type FieldControl = FormRenderField & {
  id: string;
  disabled: boolean;
  describedBy: string;
  onChange: (value: AnswerValue | undefined) => void;
};
export type FieldOptions = {
  appearance?: Readonly<Record<string, Appearance>>;
  renderControl?: (control: FieldControl) => ReactNode;
  renderAsset?: (assetId: string, alt: string) => ReactNode;
  upload?: UploadAdapter;
  /** Players for hosted video. Direct .mp4 and .webm files need none. */
  renderVideo?: (source: string, alt: string) => ReactNode;
  messages?: IssueMessages;
};
export type FieldStyle = {
  labelSize?: number;
  labelWeight?: number;
  radius?: number;
  height?: number;
};
type PaintValues = {
  fill?: string;
  color?: string;
  border?: string;
  line?: number;
  radius?: number;
  height?: number;
  size?: number;
  weight?: number;
  padding?: number;
};
export type ControlPaint = PaintValues & {
  tablet?: PaintValues;
  mobile?: PaintValues;
};
export function devicePaint(
  p: ControlPaint,
  size: import('./blocks').FormSize,
) {
  const { tablet, mobile, ...base } = p;

  return {
    ...base,
    ...(size !== 'desktop' && tablet),
    ...(size === 'mobile' && mobile),
  };
}
export type ControlSkin = Partial<
  Record<
    'base' | 'hover' | 'focus' | 'selected' | 'error' | 'disabled',
    ControlPaint
  >
>;
export type Appearance = {
  skin?: ControlSkin;
  choices?: Record<string, ControlSkin>;
  tabletLayout?: { choiceLayout?: 'auto' | 'stack' | 'row'; reverse?: boolean };
  mobileLayout?: { choiceLayout?: 'auto' | 'stack' | 'row'; reverse?: boolean };
  choiceLayout?: 'auto' | 'stack' | 'row';
  help?: ControlPaint;
  label?: ControlPaint;
  reverse?: boolean;

  style?: FieldStyle;
  mobile?: FieldStyle;
  description?: string;
  placeholder?: string;
  /** Continue, or submit, once a tap answers this question. Only where it is the
   * last one on its page and nothing else is left to answer. */
  advance?: boolean;
  variant?:
    | 'long'
    | 'telephone'
    | 'dropdown'
    | 'buttons'
    | 'scale'
    | 'stars'
    | 'emoji'
    | 'cards';
};
export type ConversationMedia = {
  /** `none` shows no media even when the whole conversation has some. */
  art?: 'none' | 'horizon' | 'coast' | 'ember' | 'image' | 'video';
  source?: string;
  alt?: string;
  /** From 672 px. Smaller screens use `mobile.side`, on top by default. */
  side?: 'left' | 'right' | 'top' | 'inline' | 'background';
  fit?: 'cover' | 'contain';
  focalX?: number;
  focalY?: number;
  /** Crops towards the focal point. 1 to 4. */
  zoom?: number;
  /** -100 to 100. Negative values darken, for text on a background. */
  brightness?: number;
  /** Tint used for the veil instead of black or white. */
  overlay?: string;
  mobile?: {
    side?: 'top' | 'inline' | 'background' | 'none';
    fit?: 'cover' | 'contain';
    focalX?: number;
    focalY?: number;
    zoom?: number;
  };
};
export type ConversationStyle = {
  align?: 'start' | 'center';
  navigation?: 'solid' | 'outline' | 'wide';
  background?: string;
  color?: string;
};
export type ConversationScreen = ConversationMedia &
  ConversationStyle & {
    title?: string;
    description?: string;
    action?: string;
  };
export type ConversationDesign = {
  enabled?: boolean;
  /** Media and style every screen inherits unless it sets its own. */
  defaults?: ConversationMedia & ConversationStyle;
  welcome?: ConversationScreen;
  /** Keyed by field ID, or `step:<id>` for a page without questions. */
  questions?: Record<string, ConversationScreen>;
  ending?: ConversationScreen;
  outcomes?: Record<string, ConversationScreen>;
  transition?: 'none' | 'fade' | 'slide';
  navigation?: 'solid' | 'outline' | 'wide';
  progress?: 'bar' | 'counter' | 'none';
};
export type Theme = {
  conversation?: ConversationDesign;
  styles?: import('./blocks').FormStyles;
  button?: ControlSkin;

  nextLabel?: string;
  submitLabel?: string;
  fullButton?: boolean;
  cover?: 'none' | 'horizon' | 'coast' | 'ember';
  accent?: 'indigo' | 'forest' | 'ink' | 'ocean' | 'rose' | 'amber';
  font?: 'serif' | 'sans';
  spacing?: 'compact' | 'roomy';
  width?: 'narrow' | 'wide';
  center?: boolean;
  round?: boolean;
  numbered?: boolean;
  hideProgress?: boolean;
  background?: 'muted' | 'card';
};
export const themes = {
  classic: {},
  journal: {
    font: 'serif',
    accent: 'forest',
    spacing: 'roomy',
    width: 'narrow',
  },
  studio: {
    round: true,
    accent: 'indigo',
    numbered: true,
    background: 'muted',
  },
} as const satisfies Record<string, Theme>;
export function fieldKey(path: ReadonlyArray<string>) {
  return JSON.stringify(path.filter((_, i) => i % 2 === 0));
}
export function controlId(prefix: string, path: ReadonlyArray<string>) {
  return prefix + '-' + encodeURIComponent(JSON.stringify(path));
}
export function ids(value: unknown): Array<string> {
  return Array.isArray(value)
    ? value.filter((x): x is string => typeof x === 'string')
    : [];
}
export function move<T>(values: ReadonlyArray<T>, from: number, to: number) {
  const next = [...values];

  if (from >= 0 && to >= 0 && to < values.length && from < values.length) {
    next.splice(to, 0, ...next.splice(from, 1));
  }

  return next;
}
/** Nothing is stored in a preview, so its receipt has no number to show. */
export const PREVIEW = 'preview';

// In-memory author sandbox. No callback, transport or host policy can be passed.
export function createPreviewSession(
  definition: Definition,
  customFields: CustomFields = surveyExtensions,
  ...[answers = {}, context = {}]: [answers?: Answers, context?: ContextValues]
) {
  const ref = { id: PREVIEW, revisionId: PREVIEW };

  const publication = {
    ref,
    definition: projectRespondentDefinition(definition),
  };

  const session: FormSession = createFormSession({
    initial: { form: ref, answers },
    publication,
    customFields,
    transport: {
      async preview() {
        const progress = evaluateProgress(
          definition,
          session.getSnapshot().answers,
          customFields,
          { context, includeStepIssues: true, includeDraftIssues: true },
        );

        return {
          kind: 'ready',
          progress: {
            ...progress,
            form: ref,
            draftIssues: progress.draftIssues ?? [],
            canSave: !progress.draftIssues?.length,
          },
        };
      },
      async submit(command) {
        if (command.intent !== 'finalize') {
          return { kind: 'rejected', problem: { code: 'REQUEST_REJECTED' } };
        }

        const result = evaluateFinalResult(
          definition,
          session.getSnapshot().answers,
          customFields,
          { context },
        );

        if (!result.ok) {
          return {
            kind: 'rejected',
            problem: { code: 'INVALID_REQUEST', issues: result.issues },
          };
        }

        return {
          kind: 'committed',
          receipt: {
            status: 'finalized',
            submission: { id: PREVIEW, version: 1 },
            replayed: false,
            ...(result.value.outcomeId && {
              outcomeId: result.value.outcomeId,
            }),
          },
        };
      },
    },
  });

  return { session, publication, customFields };
}

const expected: Record<string, string> = {
  email: 'Enter an email address, like name@example.com.',
  url: 'Enter a web address, like https://example.com.',
};

/** Words a problem for the respondent. An app's own message always wins. */
export function answerProblem(
  issue: Issue,
  type?: string,
  messages: IssueMessages = {},
) {
  const own =
    messages[issue.code] ??
    (issue.reason && messages[`${issue.code}:${issue.reason}`]);

  return (
    (!own && issue.code === 'invalid_format' && type && expected[type]) ||
    formatIssue(issue, messages)
  );
}

export * from './advance';
export * from './blocks';
export * from './journey';
