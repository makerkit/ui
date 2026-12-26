# Editable Properties verification

This is a private registry candidate. The [guide](../components/properties/README.md), [design notes](properties-design.md), [form adapters](properties-forms.md), [integrations](properties-integrations.md) and [declarations](api/properties.md) describe the source customers would own.

## Preview

Run `pnpm dev --host next-supabase` and open [Editable Properties in the component explorer](http://localhost:3100/#/properties/pipeline%20inspector). Add `--component properties` to run the independent invoice example. The following private screenshots use the shared Next Supabase explorer. Closing the deal inspector restores the owner and tags columns.

| Example                                        | Interaction to try                                                                                             |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| [Deal inspector](properties/deals.png)         | Edit the amount, simulate a concurrent update and reload. Pick an owner and open the same record on the board. |
| [Task sidebar](properties/task.png)            | Assign several people, edit the estimate and clear the due date.                                               |
| [Invoice](properties/invoice.png)              | Switch to JPY and enter a fractional amount. Correct the value and review the patch.                           |
| [Confirmation](properties/review.png)          | Return to the draft or confirm changed fields. The invoice reference stays fixed.                              |
| [Playground](properties/playground.png)        | Trigger a refusal, delayed response, stale revision, permission change or unavailable field error.             |
| [Narrow dark inspector](properties/mobile.png) | Edit with touch and check wrapping and keyboard focus.                                                         |

## Scope

The staged consumer matrix isolated the requested five families from concurrent Editor, Money Input and Data Table changes. The browser suite also exercised the shared development checkout. The reference combination includes Kanban, Filters and Entity Picker. Next and Void also include Data Table. Start has no Data Table registry entry. The original kits are read-only inputs at [these revisions](../tools/pins.json).

All seven private catalog entries have SHA-256 `ad46c61f1528748ed562eee244d56a5ea8b069c7f6d1a241fac5adb4d01dcee2`. A matching registry item alone establishes packaging only. Installation evidence requires the staged CLI, workspace wiring, package contents, host checks, production compilation and browser interactions. See [verification commands](testing.md#properties).

## Verification results

The shared checkout passed `pnpm ready` with 111 tests, including 23 Properties tests, strict consumer examples and declaration comparison. The existing process ID warning in `tools/table-production.mjs` remains. The five-family snapshot passed 80 tests. The staged CLI passed 148 tests. `pnpm test:consumer` passed, including the independent invoice, combined Next Supabase application, upgrade rehearsals and matching installation receipts.

These results include fresh staged reruns after fixing how the harness checks the React DOM peer of TanStack Store, waits for React hydration and chooses a free PGlite port. Each row passed production compilation and the listed Properties interactions. The Start production server also served the standalone invoice and ran a browser edit. Other browser checks ran against the installed development apps.

| Pinned kit          | Independent Properties | Combined Properties | Whole combined browser run    |
| ------------------- | ---------------------- | ------------------- | ----------------------------- |
| Next Supabase       | 3/3                    | 13/13               | 49/49                         |
| Next Drizzle        | 3/3                    | 13/13               | 49/49                         |
| Void Cloudflare     | 3/3                    | 13/13               | 48/49                         |
| Void Internal Tools | 3/3                    | 13/13               | 48/49                         |
| TanStack Supabase   | 3/3                    | 12/12               | 33 passed, table case skipped |
| TanStack Drizzle    | 3/3                    | 12/12               | 33 passed, table case skipped |
| TanStack Prisma     | 3/3                    | 12/12               | 33 passed, table case skipped |

All 16 shipped files matched the working package and registry item in each of the 14 disposable checkouts. The comparison checked the pinned revision, exports, package set and React resolution for the app, package, TanStack Form and its store. Twelve checkouts also produced normal success receipts. The two combined Void checkouts required a direct comparison because an existing Data Table visual test prevented those receipts. No consumer files were edited to get a passing result.

The [reviewed upgrade](../tools/properties-upgrade.mjs) used synthetic predecessor `fa306053ef90f03df686a6ac72c985d31d7b069fdc18fd588f34673ce4814fa5`. It exercised an exact-precision fix, a local conflict, a separate customization, deletion and missing bases. Only reviewed files were applied. The merged helper returned 1999 cents for 19.99 USD and the upgraded web app typechecked.

The full browser run on the shared Next Supabase explorer passed 94 of 97 cases, including all 14 Properties cases. After refreshing the shared host the deal popover test and the Properties explorer test passed. Two existing snapshots still differed in the shared checkout, `filters-default.png` and `table-Deals.png`. The diffs are in the pipeline toolbar, stage and amount columns. The isolated Next combinations used the earlier Data Table and Filters sources and passed their visual checks.

## Release status

**Hold distribution.** The original `pnpm releasecheck` failed. Both Void combinations still fail the mobile Data Table screenshot. The existing icon-only Columns control fits on one line and the reference has a labeled button on a second line. The height changes from 1101 to 1069 pixels. No snapshots or tolerances were changed.

The separate Filters runs on both Void kits, Next Drizzle, TanStack Supabase and TanStack Prisma and the standalone Entity Picker runs on both Void kits and TanStack Supabase also failed during the concurrent run. The automatic approval review timed out twice before their grouped serial rerun could start. The Properties results above do not certify those standalone plugins. A clean release run is required.

## Limits

Fixtures use local records and synthetic failures. Applications must enforce authorization, revision checks, idempotency, filtering and reconciliation. Browser coverage uses Chromium with emulated touch. Physical devices and manual screen-reader testing remain open. Public registry access, licensing, recovery of immutable releases, coordinated CLI rollout and deployment to production are separate release gates. No packages or registry entries were published.
