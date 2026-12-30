import assert from 'node:assert/strict';

import { createBooking } from '@makerkit/booking';
import { memoryAdapter } from '@makerkit/booking/memory';
import {
  AcceptanceRefused,
  FormsError,
  surveyFields,
  type FormsCollectorClient,
  type Submission,
} from '@makerkit/forms';
import { createTestForms } from '@makerkit/forms-testing';
import { createCollectorHandlers } from '@makerkit/forms/http';
import { createTestPublicIntake } from '@makerkit/public-intake/testing';
import { fakeClock } from '@makerkit/stack-kit/testing';

import {
  templates,
  workshop,
  workshopDesign,
  createStudioDocument,
  planDocumentEdit,
  documentPage,
  type Presentation,
  quote,
  lead,
  routeEdit,
  createAuthoringDraft,
  prepareStudioPublication,
  previewStudioDefinition,
  instantiate,
} from '@kit/form-studio/model';
import {
  createFormSession,
  createFetchFormTransport,
  projectFormStep,
  createFormJourney,
  surveyExtensions,
  type FormTransport,
  type FlowDefinition,
} from '@kit/forms/model';

import { custom, sku } from '../../previews/forms/sku.ts';
import { loadForm, publishForm, saveForm, type Designs } from './studio.mts';

const today = '2027-01-11',
  epoch = '2027-01-10T08:00:00Z';
import { collect } from './public.mts';

function transport(collector: FormsCollectorClient): FormTransport {
  return {
    async submit(command) {
      try {
        return { kind: 'committed', receipt: await collector.submit(command) };
      } catch (error) {
        if (error instanceof FormsError)
          return {
            kind: 'rejected',
            problem: { code: error.code, issues: error.issues },
          };

        throw error;
      }
    },
    async preview(command) {
      return {
        kind: 'ready',
        progress: await collector.previewProgress(command),
      };
    },
  };
}

const policy = { id: 'accept', version: 1 };

const db = await createTestForms({
  customFields: [...surveyFields, sku],
  policies: [
    {
      ...policy,
      async accept({ submission, tx }) {
        await tx.query('insert into accepted (id) values ($1)', [
          submission.ref.id,
        ]);

        if (submission.answers.name === 'Refused')
          throw new AcceptanceRefused('refused');
      },
    },
  ],
  async verifyAttachments({ attachments }) {
    if (attachments.some((a) => a.fileIds.some((id) => id !== 'file_verified')))
      throw new FormsError('INVALID_ANSWERS', 'Invalid file');
  },
  async verifyLookups({ lookups }) {
    if (lookups.some((l) => l.selectedId !== 'approved'))
      throw new FormsError('INVALID_ANSWERS', 'Invalid record');
  },
});

try {
  await db.executor.query('create table accepted(id text primary key)', []);
  const team = db.forms.forTenant('north');
  const other = db.forms.forTenant('south');
  const user = team.forCollector('visitor');
  const client = transport(user);
  for (const d of Object.values(templates)) instantiate(d);

  const editable = await team.createForm({
    key: 'north',
    definition: lead,
    policy,
  });

  const draft = createAuthoringDraft({
    editable,
    definition: lead,
    published: null,
  });

  assert.equal(
    draft.apply(
      routeEdit(lead, 'brief', { outcome: 'review' }, 0).map((c) =>
        c.type === 'step.branches'
          ? {
              ...c,
              branches: c.branches.map((b) => ({
                ...b,
                when: { field: 'budget', op: 'lt', value: '7500.00' },
              })),
            }
          : c,
      ),
      0,
    ).kind,
    'applied',
  );

  const saved = draft.capture();

  const ref = await team.updateDefinition({
    form: saved.form,
    definition: JSON.parse(JSON.stringify(saved.definition)),
  });

  assert(draft.acknowledge(saved, ref));
  const reviewed = draft.capture();
  const publish = prepareStudioPublication(reviewed, crypto.randomUUID());
  const publication = await team.publishDefinition(publish);

  assert.deepEqual(
    (await team.publishDefinition(publish)).ref,
    publication.ref,
  );

  assert.deepEqual(
    (await team.getPublishedForm('north'))?.ref,
    publication.ref,
  );

  const answers = { name: 'Ada', email: 'ada@example.org', budget: '6000.00' };
  const simulated = previewStudioDefinition(reviewed.definition, { answers });
  assert(simulated.ok);
  const actual = await user.previewProgress({ form: publication.ref, answers });
  assert.equal(actual.outcomeId, 'review');

  assert.deepEqual(
    actual.steps.map((s) => s.id),
    simulated.value.progress.steps.map((s) => s.id),
  );

  assert.equal(
    projectFormStep({
      definition: publication.definition,
      step: actual.steps[0]!,
      answers,
    }).length,
    7,
  );

  const initial = { form: publication.ref, answers };

  const session = createFormSession({
    publication,
    initial,
    transport: client,
  });

  const first = await session.save();
  assert(first.kind === 'committed');
  const id = first.receipt.submission.id;
  const submission = await user.getSubmission(id);
  assert(submission);
  assert.equal(await team.forCollector('stranger').getSubmission(id), null);
  assert.equal(await other.getSubmissionForReview(id), null);

  const newer = await team.publishDefinition({
    form: { id: ref.id, version: ref.version + 1 },
    publicationId: crypto.randomUUID(),
    definition: lead,
    previousAcceptance: 'closing',
  });

  assert.notEqual(newer.ref.revisionId, publication.ref.revisionId);
  const view = await user.getSubmissionView(id);
  assert.deepEqual(view?.publication.ref, publication.ref);

  const resume = (submission: Submission) =>
    createFormSession({
      initial: { submission },
      publication,
      transport: client,
    });

  const local = resume(submission),
    remote = resume(submission);

  local.setAnswer('name', 'Local');
  remote.setAnswer('name', 'Remote');
  assert.equal((await remote.save()).kind, 'committed');
  assert.equal((await local.save()).kind, 'rejected');
  const latest = await user.getSubmission(id);
  assert(latest);
  assert.equal(local.rebase(latest).kind, 'conflict');
  assert.equal(local.rebase(latest, { name: 'keep-local' }).kind, 'rebased');
  assert.equal((await local.finalize()).kind, 'committed');

  const amendment = await user.submit({
    form: newer.ref,
    answers,
    amendsSubmissionId: id,
    intent: 'finalize',
    idempotencyKey: 'amend',
  });

  assert.equal(
    (await team.getSubmissionLineageForReview(id))?.nextSubmissionId,
    amendment.submission.id,
  );

  const retry = createFormSession({
    initial: { form: newer.ref, answers },
    publication: newer,
    transport: {
      async submit(r) {
        const receipt = await user.submit(r);
        if (!receipt.replayed) throw Error('Lost response');
        return { kind: 'committed', receipt };
      },
    },
  });

  assert.equal((await retry.finalize()).kind, 'uncertain');
  const recovered = await retry.retry();
  assert(recovered.kind === 'committed' && recovered.receipt.replayed);

  assert.equal(
    (await team.getSubmissionForReview(recovered.receipt.submission.id))
      ?.answers.name,
    'Ada',
  );

  const reject = {
    form: newer.ref,
    answers: { ...answers, name: 'Refused' },
    intent: 'finalize' as const,
    idempotencyKey: 'reject',
  };

  await assert.rejects(user.submit(reject), { code: 'ACCEPTANCE_REFUSED' });

  assert.equal(
    (await db.executor.query('select * from accepted', [])).rows.length,
    3,
  );

  assert.equal(
    (
      await team.querySubmissionsForReview({
        formId: ref.id,
        answerPaths: ['name'],
      })
    ).items.length,
    3,
  );

  const funnel = await team.getSubmissionFunnelForReview({ form: newer.ref });
  assert.equal(funnel?.finalized, 2);
  let csv = '';

  assert.equal(
    (
      await team.exportSubmissionsForReview(
        { formId: ref.id, answerPaths: ['name'] },
        {
          format: 'csv',
          write(chunk) {
            csv += chunk;
          },
        },
      )
    ).count,
    3,
  );

  assert.match(csv, /Ada/);

  console.log(
    'Authoring, replay, pinned resume, merge, amendment, review, CSV, funnel, rollback and isolation passed',
  );

  const create = async (key: string, definition: FlowDefinition) =>
    team.publish({ form: await team.createForm({ key, definition }) });

  // The host stores design against the exact Stack publication and tenant.
  // This table is local to the integration fixture.
  await db.executor.query(
    'create table studio_design(tenant text, publication jsonb, design jsonb, primary key(tenant, publication))',
    [],
  );

  const plan = planDocumentEdit(
    createStudioDocument(workshop, workshopDesign),
    [{ type: 'step.copy', stepId: 'session', newStepId: 'repeatSession' }],
  );

  assert(plan.ok);

  const workshopForm = await team.createForm({
    key: 'workshop',
    definition: plan.value.definition,
  });

  const publishDesign = (rollback = false) =>
    db.executor.transaction(async (tx) => {
      const revision = await team
        .inTransaction(tx)
        .publish({ form: workshopForm });

      await tx.query('insert into studio_design values ($1,$2,$3)', [
        'north',
        JSON.stringify(revision.ref),
        JSON.stringify(plan.value.presentation),
      ]);

      if (rollback) throw Error('Interrupted publication');
      return revision;
    });

  await assert.rejects(publishDesign(true), /Interrupted publication/);

  assert.equal(
    (await db.executor.query('select * from studio_design', [])).rows.length,
    0,
  );

  assert(!(await team.getPublishedForm('workshop')));
  await publishDesign();

  const loadedWorkshop = await team.getPublishedForm('workshop');
  assert(loadedWorkshop && 'steps' in loadedWorkshop.definition);

  const readDesign = async (tenant: string) =>
    (
      await db.executor.query(
        'select design from studio_design where tenant=$1 and publication=$2',
        [tenant, JSON.stringify(loadedWorkshop.ref)],
      )
    ).rows;

  // The server functions from the Form Studio guide, on the same store.
  const table = new Map<string, Presentation>();

  const designs: Designs = {
    read: async (key) =>
      table.get(key) ?? { theme: {}, appearance: {}, layouts: {} },
    write: async (key, design) => void table.set(key, design),
  };

  const opened = await loadForm(team, designs, workshopForm.id);
  assert.deepEqual(opened.published, loadedWorkshop.ref);

  const written = await saveForm(team, designs, {
    form: opened.editable,
    definition: opened.definition,
    presentation: plan.value.presentation,
  });

  await assert.rejects(
    saveForm(team, designs, {
      form: opened.editable,
      definition: opened.definition,
      presentation: opened.presentation,
    }),
  );

  const release = {
    form: written,
    definition: opened.definition,
    publicationId: crypto.randomUUID(),
    expectedPublishedRevisionId: loadedWorkshop.ref.revisionId,
  };

  const done = await publishForm(
    team,
    designs,
    release,
    plan.value.presentation,
  );

  assert.deepEqual(
    (await publishForm(team, designs, release, plan.value.presentation))
      .published,
    done.published,
  );

  assert.deepEqual(
    table.get(done.published.revisionId),
    plan.value.presentation,
  );

  assert.equal((await readDesign('south')).length, 0);
  const stored = (await readDesign('north'))[0] as { design: Presentation };

  const second = documentPage(
    loadedWorkshop.definition.steps[1]!,
    stored.design,
  );

  // The template's own blocks, and a container for each column that lacked one.
  assert.deepEqual(second.all.map((block) => block.id).sort(), [
    'art',
    'attendee',
    'column:art',
    'column:email',
    'column:name',
    'copy',
    'details',
    'email',
    'name',
    'opening',
    'time',
    'title',
  ]);

  assert.equal(second.byId.get('art')?.mobile?.height, 96);
  assert.equal(second.byId.get('name')?.field, 'name_copy');

  assert.equal(
    stored.design.appearance['["name_copy"]']?.placeholder,
    'Your full name',
  );

  console.log(
    'Copied workshop publication, tenant-scoped design and field references passed',
  );

  const form = await create('vendor', {
    ...templates['Vendor application']!,
    steps: [
      ...templates['Vendor application']!.steps,
      {
        id: 'directory',
        fields: [
          {
            type: 'lookup',
            source: { id: 'vendors', version: 1 },
            id: 'vendor',
            label: 'Vendor',
            required: true,
          },
        ],
      },
    ],
  });

  const progress = await user.previewProgress({
    form: form.ref,
    answers: { country: 'other' },
  });

  assert(progress.steps[0]?.requiredFieldIds.includes('tax'));

  const application = createFormSession({
    initial: { form: form.ref, answers: { country: 'us' } },
    publication: form,
    transport: client,
  });

  assert.equal(
    (await application.captureCheckpoint('company')).kind,
    'committed',
  );

  for (const id of ['a', 'b'])
    application.editRepeat(['contacts'], {
      op: 'append',
      item: {
        id,
        values: {
          name: id,
          locations: [{ id: 'home', values: { address: 'Main' } }],
        },
      },
    });

  application.editRepeat(['contacts'], { op: 'reorder', itemIds: ['b', 'a'] });
  application.setAnswer('vendor', 'approved');
  application.setAnswer('insurance', ['file_expired']);
  assert.equal((await application.finalize()).kind, 'rejected');
  application.setAnswer('insurance', ['file_verified']);
  application.setAnswer('vendor', 'revoked');
  assert.equal((await application.finalize()).kind, 'rejected');
  application.setAnswer('vendor', 'approved');
  const registered = await application.finalize();
  assert(registered.kind === 'committed');
  const record = await user.getSubmission(registered.receipt.submission.id);

  assert.deepEqual(
    record?.answers.contacts,
    application.getSnapshot().answers.contacts,
  );

  const groups = new Map<string, string>();

  const projection = {
    formId: form.ref.id,
    answerPaths: [
      ['contacts', 'name'],
      ['contacts', 'locations', 'address'],
    ],
  };

  const flat = await team.exportSubmissionsForReview(projection, {
    format: 'flat_csv',
    write() {},
    writeRepeat(path, chunk) {
      const name = path.join('.');
      groups.set(name, (groups.get(name) ?? '') + chunk);
    },
  });

  assert.equal(flat.count, 1);
  assert.match(groups.get('contacts.locations') ?? '', /Main/);
  let ndjson = '';

  await team.exportSubmissionsForReview(projection, {
    format: 'ndjson',
    write(chunk) {
      ndjson += chunk;
    },
  });

  assert.match(ndjson, /Main/);
  assert(!ndjson.includes('file_verified'));
  const contact = await create('contact-http', templates['Contact us']!);

  const handlers = createCollectorHandlers({
    forms: db.forms,
    resolveContext: () => ({ tenantId: 'north', collectorId: 'http' }),
    authorize: (_scope, operation, command) =>
      ['submit', 'preview'].includes(operation) &&
      !!command &&
      typeof command === 'object' &&
      'form' in command &&
      !!command.form &&
      typeof command.form === 'object' &&
      'id' in command.form &&
      command.form.id === contact.ref.id &&
      'revisionId' in command.form &&
      command.form.revisionId === contact.ref.revisionId,
  });

  const http = createFetchFormTransport({
    submitUrl: 'https://example.test/submit',
    previewUrl: 'https://example.test/preview',
    fetch: async (url, init) => {
      const request = new Request(url, init);

      return new URL(request.url).pathname === '/preview'
        ? handlers.preview(request)
        : handlers.submit(request);
    },
  });

  const visitor = createFormSession({
    transport: http,
    publication: contact,
    initial: { form: contact.ref },
  });

  visitor.setAnswer('email', 'test@example.test');
  assert.equal((await visitor.preview()).kind, 'ready');
  assert.equal((await visitor.finalize()).kind, 'committed');

  const denied = await http.submit({
    form: publication.ref,
    intent: 'finalize',
    answers: {},
    idempotencyKey: 'bad-form',
  });

  assert(denied.kind === 'rejected' && denied.problem.code === 'FORBIDDEN');
  console.log('Authorized Fetch preview and submission passed');

  const product = await create('sku', custom);

  const order = (value: string) =>
    user.submit({
      form: product.ref,
      intent: 'finalize',
      answers: { product: { type: 'custom', value } },
      idempotencyKey: value,
    });

  await assert.rejects(
    order('incorrect'),
    (error: unknown) =>
      error instanceof FormsError && error.code === 'INVALID_ANSWERS',
  );

  assert.equal((await order('SKU-1234')).status, 'finalized');

  const price = await create('estimate', quote);

  const calc = await user.submit({
    form: price.ref,
    intent: 'finalize',
    answers: { budget: '1000.01', days: '3' },
    idempotencyKey: 'estimate',
  });

  assert.equal(
    (await user.getSubmission(calc.submission.id))?.answers.total,
    '3000.03',
  );

  const quiz = await create('quiz', {
    formatVersion: 2,
    steps: [
      { id: 'test', fields: [{ type: 'number', id: 'value', label: 'Value' }] },
    ],
    privateScores: [{ id: 'score', formula: { op: 'field', field: 'value' } }],
  });

  assert(!('privateScores' in quiz.definition));

  const score = await user.submit({
    form: quiz.ref,
    answers: { value: 4 },
    intent: 'finalize',
    idempotencyKey: 'quiz',
  });

  assert.equal(
    (await team.getSubmissionForReview(score.submission.id))?.privateScores
      .score,
    4,
  );

  assert(
    !('privateScores' in (await user.getSubmission(score.submission.id))!),
  );

  const research = await create('research', templates['Product research']!);

  const journey = createFormJourney({
    publication: research,
    session: createFormSession({
      publication: research,
      initial: { form: research.ref },
      transport: client,
      customFields: surveyExtensions,
    }),
  });

  assert.equal((await journey.refresh()).kind, 'ready');

  console.log(
    'Checkpoint, nested repeats, file and catalog verification, exact totals, survey and private scoring passed',
  );

  const guard = createTestPublicIntake();

  for (const [key, published, body] of [
    ['lead', newer, answers],
    [
      'contact',
      await create('contact', templates['Contact us']!),
      { email: answers.email },
    ],
    [
      'feedback',
      await create('feedback', templates['Customer feedback']!),
      { name: 'Julie', rating: 5, nps: 8 },
    ],
  ] as const) {
    const send = (origin = 'https://example.com', payload: unknown = body) =>
      collect(guard.guard, guard.request(payload, { origin }), {
        collector: user,
        published,
        requestId: 'public-' + key,
        origin: 'https://example.com',
        clientIp: '203.0.113.4',
      });

    assert(!(await send('https://other.example')).ok);
    assert(!(await send(undefined, { junk: 'x'.repeat(9000) })).ok);
    guard.setLimiter('denied');
    assert(!(await send()).ok);
    guard.setLimiter('allowed');
    assert((await send()).ok, key);
  }

  console.log('Public Intake contact, lead and feedback passed');
  const clock = fakeClock(epoch);

  const booking = createBooking({
    clock,
    adapter: memoryAdapter({ clock }),
  }).forTenant('north');

  const room = await booking.resources.create({
    kind: 'room',
    name: 'Studio A',
  });

  await booking.schedules.create({
    resourceId: room.id,
    name: 'Office hours',
    isDefault: true,
    timeZone: 'UTC',
    rules: [{ weekday: 1, start: '09:00', end: '12:00' }],
  });

  await booking.bookingTypes.create({
    id: 'sales',
    name: 'Consultation',
    durationMinutes: 30,
    assignments: [{ resourceId: room.id }],
  });

  const slots = await booking.availability.list({
    bookingTypeId: 'sales',
    dates: { from: today, to: today, timeZone: 'UTC' },
  });

  const appointment = await create(
    'consultation',
    templates['Appointment request']!,
  );

  const slot = slots.slots[0]!;

  const request = {
    form: appointment.ref,
    answers: {
      name: 'Ada',
      email: answers.email,
      date: today,
      time: slot.startsAt.slice(11, 16),
    },
    idempotencyKey: 'consult',
    intent: 'finalize' as const,
  };

  const reserve = async () => {
    const receipt = await user.submit(request);

    return booking.bookings.create({
      bookingTypeId: 'sales',
      startsAt: slot.startsAt,
      idempotencyKey: 'booking-' + receipt.submission.id,
    });
  };

  const reservation = await reserve();
  assert.equal((await reserve()).id, reservation.id);
  console.log('Booking memory adapter and Forms replay passed');
} finally {
  await db.close();
}
