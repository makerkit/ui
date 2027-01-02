# Forms

> **v1 Alpha** · This API may change before v1 is stable. Review updates against your local edits before deploying.

**Built with** MakerKit Forms provides the definition model (`@makerkit/forms-core`) and respondent sessions (`@makerkit/forms-client`). React and `@kit/ui` render the fields. `@kit/editor/render` displays rich text.

Render a versioned Stack definition in React 19. Keep ordinary sign-in and settings forms on the host controls. Use Editable Properties for changes to an existing record.

Try the full-page [lead intake example](https://ui.makerkit.dev/screens/intake). Submit an enquiry and see the answers and proposed route in the staff queue.

## Try a local response

The MakerKit CLI command is `npx @makerkit/cli plugins add editor forms`. It targets `packages/ui/src/plugins/forms`. Include this source in the host Tailwind scan. Use the public Field, Input, Textarea, Select, Button, Progress, Dialog, Sheet and Popover exports. The manifest pins `@makerkit/forms-core` and `@makerkit/forms-client` 1.0.1 and uses types from `@makerkit/forms` 1.0.1. Keep server implementations on the server. No Studio, Workflow Builder or charts are needed.

Paste this into a client module and try submitting an empty answer, then an email. This sandbox validates and returns a local receipt. Nothing survives remount.

```tsx
'use client';
import { useState } from 'react';

import { createPreviewSession } from '@kit/forms/model';
import { FormRenderer } from '@kit/forms/renderer';

export default function Contact() {
  const [demo] = useState(() =>
    createPreviewSession({
      formatVersion: 1,
      fields: [
        { id: 'email', label: 'Your email', type: 'email', required: true },
      ],
    }),
  );
  return <FormRenderer {...demo} />;
}
```

## Collect a real submission

Load a respondent-safe publication in an authorized loader. Key this component by tenant, collector, permission revision, publication and draft identity. Recreate the session when any changes. Never send a private scoring definition, secret context or arbitrary authoring data to the respondent.

```tsx
'use client';
import { useState } from 'react';

import { FormWizard } from '@kit/forms';
import {
  createFormSession,
  createFetchFormTransport,
  surveyExtensions,
  type Publication,
  type FormSessionOptions,
} from '@kit/forms/model';

export function Collect({
  publication,
  initial,
}: {
  publication: Publication;
  initial: FormSessionOptions['initial'];
}) {
  const [session] = useState(() =>
    createFormSession({
      publication,
      initial,
      customFields: surveyExtensions,
      transport: createFetchFormTransport({
        submitUrl: '/api/forms/submit',
        previewUrl: '/api/forms/preview',
      }),
    }),
  );
  return (
    <FormWizard
      session={session}
      publication={publication}
      customFields={surveyExtensions}
      saveDraft
      autosaveMs={1200}
    />
  );
}
```

Start with `initial={{ form: publication.ref }}`. For resume pass `initial={{ submission }}` and load its matching historical publication. Mount the two POST handlers returned by `createCollectorHandlers` from `@makerkit/forms/http`. Resolve the tenant and collector from trusted session state. Authorize each operation, publication and submission. Provide server preview for trusted context. Revalidate all answers, active options, lookup IDs and attachment ownership in the service. Supply an application confirmation dialog via `confirm` returning a preview token or null to cancel.

Use `latest` to fetch a conflicting draft and review local versus server choices. On uncertain writes use the session retry action with the original key. Wire `onRecovery` to your authenticated receipt and draft recovery flow after reload. Persist only scoped, protected recovery data under an explicit retention policy. Avoid logging answers or request bodies. Use `onComplete` for a UI transition after finalization. Durable work belongs in acceptance or an outbox.

## Choose a presentation

Pass `translate(label)` to `FormRenderer`, `FormWizard` or `ConversationalForm` for draft status, save and recovery controls, and default action labels. `FormDraftIndicator` also accepts it directly. Keep `{field}` in the conflict message. Author-provided labels, theme overrides and `submitLabel` take precedence.

Set `theme.conversation.enabled` to open a `FormRenderer` in conversational mode by default. An explicit `mode` takes precedence. Import `ConversationDesign` and `ConversationScreen` from `@kit/forms/model`. Use `welcome`, `questions` keyed by field ID, `ending` and `outcomes` keyed by outcome ID. Omit `welcome` to begin with the first question. Outcome designs fall back to the default ending.

```tsx
const conversation: ConversationDesign = {
  enabled: true,
  welcome: { title: 'Join the workshop', action: 'Start', art: 'coast' },
  questions: { email: { art: 'ember', side: 'right' } },
  ending: { title: 'You’re registered' },
  transition: 'fade',
  navigation: 'outline',
  progress: 'counter',
};
```

For your own media, use `art: 'image'` or `art: 'video'` with an authorized `source` and `alt` text. `side` is `left`, `right`, `top`, `inline` or `background` from 672 px. `mobile` sets the arrangement below that width, on top by default. `focalX`, `focalY` and `zoom` choose what stays visible, `brightness` and `overlay` keep text readable on a background. `defaults` holds the media and style every screen inherits. Direct `.mp4` and `.webm` files play as they are. Pass `renderVideo(source, alt)` for a hosted player. Sources must be HTTPS or root-relative.

Pass `startAt` to open a journey at a given question, for example to continue from a link. Moving between screens puts the cursor in the answer. Pass `autoFocus` to do the same when the first one loads. It is off by default, so an embedded form never takes the focus from the page around it.

A server-rendered form can be used before its JavaScript arrives. Answers entered early are kept, and an early submit waits for the page instead of reloading it with the answers in the address.

Set `screen` on a layout group to show its questions together on one conversational screen. Other presentations ignore it.

The public `ConversationFrame` wraps custom content in the same responsive layout. Pass a stable screen `identity`, the `screen`, an optional `transition` and the screen's `position`, so going back moves the other way. Motion respects the respondent’s reduced motion setting.

- `FormRenderer` projects the active path. `FormWizard` pages through it and captures marked checkpoints with `saveDraft` enabled. `ConversationalForm` from `@kit/forms/conversational` uses the Stack journey. Add `welcome` and optional `groups` of field IDs. Use Stack recall such as `{{name|friend}}`. Pass a stable `onActivity` for permitted journey events only.
- `FormEmbed` takes a title and `inline`, `page`, `sheet`, `dialog` or `popover`. Keep the session above overlays. Use `theme`, `header`, `footer`, `submitLabel` and `completion` to customize the experience. Set `appearance={{ '["message"]': { variant: 'long' } }}` using ordinary JSON quotes, or construct keys with `fieldKey(['message'])`. Appearance never changes stored values.
- Native fields cover text, email, URL, date, time, number, decimal strings, boolean, choice, multi-choice, rating, repeat, lookup, multi-lookup, attachment and numeric or decimal calculations. Use `questions.nps`, `questions.ranking` and `questions.matrix` with matching survey registrations. IDs persist across label changes. Repeat paths alternate field IDs and stable row IDs. Keep optional false and zero distinct from clearing an answer.
- Return a component from `renderControl` for a lookup, custom extension or monetary amount. Return undefined for the default. Use controlled values and `onChange(undefined)` to clear. Provide `upload` for attachments and `renderAsset` for authorized option imagery. Keep native File objects local. See the integration guide for adapters.
- Translate definition labels, `messages` for SDK issues, buttons and receipt copy in the editable source. Preserve legend, help and error associations, keyboard operation and focus after validation. Verify your theme, long translations, touch and assistive technology. Never nest the renderer inside another form.

## One-tap answers

Set `variant: 'buttons'` on a choice to draw its options as buttons. Set `advance: true` to continue, or submit on the last page, as soon as it is answered. Together they make a pop-up that takes one tap per question:

```tsx
const tap = { variant: 'buttons', advance: true } satisfies Appearance;

<Dialog open={open} onOpenChange={setOpen}>
  <DialogContent>
    <DialogTitle className="sr-only">Quick question</DialogTitle>
    <FormRenderer
      session={session}
      publication={publication}
      mode="wizard"
      appearance={{ '["plan"]': tap, '["team"]': tap }}
      onComplete={() => rememberAnswered()}
    />
  </DialogContent>
</Dialog>;
```

`advance` also works on yes or no, ratings and number scales. Dropdowns and consent ignore it. The form continues only when:

- the question is the last one shown on its page, and every other question there is answered
- the answer brought up no follow-up question and the page has no errors
- it was a tap, a click, Space or the letter printed on a choice. Arrow keys only move between the choices.

Another tap within the short pause replaces the answer, and any other input stops it. Tapping the answer already given continues too, after going back or a failed submission. Continue is hidden while a required one-tap question is the only one on the page and has no answer. An optional question keeps the button, so it can be skipped. `confirm`, checkpoints and server validation run as they do for the button.

Open **Pop-up poll** in the Forms explorer.

## Responsive page layouts

Pass `layouts` as part of the versioned presentation to `FormRenderer` or `FormWizard`. The keys are step IDs. Use the same presentation that Studio captured at publication.

```tsx
import type { FormLayouts } from '@kit/forms/model';

const layouts: FormLayouts = {
  contact: [
    { kind: 'slot', id: 'intro' },
    {
      kind: 'group',
      id: 'row',
      style: { columns: 2, ratio: 44, gap: 16 },
      mobile: { gap: 8 },
      children: [
        { kind: 'slot', id: 'customer', field: 'name' },
        { kind: 'slot', id: 'address', field: 'email' },
      ],
    },
  ],
};
```

For a page containing a heading, name and email, this creates a 44/56 split and stacks the inputs in a narrow embed. Keep block IDs unique within a page. Fields reference stable IDs. Unnamed content slots follow the order of Stack headings and paragraphs. `bindBlocks` matches slots to projected nodes, omits unavailable fields and recovers unplaced questions. All modes share the block renderer. `projectedBlocks` prunes the authored tree against the visible SDK nodes for each screen and preserves the original slot IDs. The conversation journey still decides which questions appear together.

Use `FormLayoutBlock.style`, `tablet` and `mobile` for the base, below 624 px and below 448 px respectively. Breakpoints measure the form container. `blockStyle` resolves the linked `theme.styles` entry by `token`, then local properties at each width. Every child of a multi-column group is itself a group, so a column can hold several blocks. Older layouts with questions directly in the row are read that way and render the same. Run `normalizeColumns(roots, styles)` once to store them in the new shape. Mobile groups stack by default. Set mobile columns or row direction explicitly to opt out. Width uses `fill`, `auto`, `px` or `%` plus `widthValue`. Spacing and edge widths accept independent top, right, bottom and left values.

Use `appearance[JSON.stringify([fieldId])].skin` for default (`base`), hover, focus, selected, error and disabled paint. `choices` maps option IDs to skins. `label` and `help` take a single paint object, and `theme.button` takes a skin. Supply six-digit hex colors and numeric dimensions.

For three or more columns, `tracks` holds relative widths such as `[1, 2, 1]`. Two columns use `ratio` as a percentage. A child can specify `start`, `span`, `rowSpan`, `self`, `justifySelf`, `grow`, `minHeight`, `x`, `y`, `z` and `order`. Mobile resets spans and column starts before applying explicit overrides. Sibling order controls rendered and tab order. Stack evaluates rules in the order of `fields`, so keep that order the same as the display order. Studio does this for you, and its publication review reports a saved form where they differ and a rule would miss its answer.

Use `hidden` for content and decoration. The renderer ignores it for a question or a section containing questions. Supply `source` and `fit` on tablet or mobile for alternate artwork. Each `ControlPaint` supports partial `tablet` and `mobile` overrides, including individual button and choice states. `devicePaint` merges values from large to small. Use `tabletLayout` and `mobileLayout` for label position and choice arrangement.

Rich text uses `@kit/editor/render`. Validate the Editor JSON, answer references, allowed media URLs and layout against the authorized definition on the server before saving or publishing. Preserve both the Stack content and the companion presentation in the same revision. Answer mentions resolve through the active respondent path.

The available kinds are `slot`, `group`, `image`, `divider` and `spacer`. Images accept a root-relative or HTTPS source, alternative text and cover or contain fitting. A local illustration fills empty image blocks. Check authorized media origins, IDs, style values, nesting depth and size on the server before publishing. Only include presentation data safe to expose publicly. Use `BlockFrame` from the renderer entry to share the same container breakpoints in a custom editor.

## Shared appearance

Pass a presentation alongside the definition, for example `theme={{ cover: 'coast', accent: 'forest', font: 'serif' }}`. Covers are optional local SVGs. Choose `horizon`, `coast`, `ember` or `none`. Choose an accent from `ink`, `indigo`, `forest`, `ocean`, `rose` or `amber`. Use `spacing`, `width`, `background`, `numbered`, `center`, `round` and `hideProgress` for layout. The client exports `FormCover`, `accents`, `paper(theme)` and `ink(theme)` for custom shells. Store the presentation with the published version when historical rendering matters.

Use `theme.nextLabel`, `theme.submitLabel` and `theme.fullButton` to customize navigation. An explicit `submitLabel` prop takes precedence. Field styles follow the available form width, including inside narrow embeds on desktop. Below 28rem, `mobile` overrides individual `style` values. Label size, corner radius and minimum input height use pixels.

```tsx
import { fieldKey } from '@kit/forms/model';

<FormRenderer
  {...props}
  appearance={{
    [fieldKey(['email'])]: {
      label: { weight: 600 },
      skin: { base: { mobile: { height: 52, radius: 14 } } },
    },
  }}
/>;
```

## Public modules

`@kit/forms/model` exposes Core, session helpers, field keys and preview utilities. `@kit/forms/renderer` includes individual field, survey, repeat, upload, progress, error, draft, completion and embed components. `@kit/forms` reexports the client UI. Preserve the client boundary and review customized files against their original base when upgrading.
