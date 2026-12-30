import {
  validateFinalAnswers,
  type FormsCollectorClient,
  type PublishedForm,
} from '@makerkit/forms';
import { isRefusal, type IntakeGuard } from '@makerkit/public-intake';
// Server-only. Resolve all three arguments from trusted route/session state.
// Intended for small public forms without uploads, trusted context or custom fields.
export async function collect(
  guard: IntakeGuard,
  request: Request,
  scope: {
    clientIp: string;
    collector: FormsCollectorClient;
    published: PublishedForm;
    requestId: string;
    origin: string;
  },
) {
  const { collector, published, origin, requestId, clientIp } = scope;

  const result = await guard.accept(request, {
    clientIp,
    origins: [origin],
    bounds: { maxBytes: 8192 },
    limits: () => [
      { key: 'collect/' + published.ref.id, limit: 100, windowSeconds: 60 },
    ],
    schema: {
      '~standard': {
        version: 1,
        vendor: 'forms',
        validate(input) {
          if (!input || typeof input !== 'object' || Array.isArray(input))
            return { issues: [{ message: 'Check the answers' }] };

          const valid = validateFinalAnswers(
            published.definition,
            input as Record<string, unknown>,
          );

          if (!valid.ok) return { issues: [{ message: 'Check the answers' }] };
          return { value: input as typeof valid.value.answers };
        },
      },
    },
  });

  if (isRefusal(result)) return { ok: false as const };

  try {
    const receipt = await collector.submit({
      form: published.ref,
      answers: result.body,
      intent: 'finalize',
      idempotencyKey: requestId,
    });

    return { ok: true as const, receipt };
  } catch {
    return { ok: false as const };
  }
}
