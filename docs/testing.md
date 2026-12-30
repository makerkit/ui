# Test component changes

Follow the [host setup guide](development.md) to prepare the shared explorer. Run these commands from the repository root.

| Command                                  | Scope                                                                       |
| ---------------------------------------- | --------------------------------------------------------------------------- |
| `pnpm test`                              | Check registry imports and run the component tests.                         |
| `pnpm exec vp test run components/inbox` | Run one component’s tests. Replace `inbox` with its package directory name. |
| `pnpm check`                             | Check formatting, typed lint rules and TypeScript.                          |
| `pnpm build`                             | Emit declarations and generate registry items.                              |
| `pnpm api-report --check`                | Compare the built declarations with the [API reference](api).               |
| `pnpm ready`                             | Build, run the checks and tests, and verify the API reference.              |

For an intentional public API change, run `pnpm build && pnpm api-report` and review the resulting diff. See the [component authoring guide](component-authoring.md) for the extensibility standard.

## Claude Code

After Claude edits or writes a JavaScript or TypeScript file, the [project hook](../.claude/settings.json) runs `vp check` on that file. Files under `components/*/src` also get the strict Void lint rules. The hook reports failures to Claude and leaves the file unchanged. Shell edits bypass this hook, so run `pnpm ready` and `pnpm lint:void` before handing off a change.

## Test in the explorer

Use the existing Next.js Supabase explorer at [localhost:3100](http://localhost:3100/). If it is stopped, start it with `HOST_FOLDER=next-supabase pnpm dev --host next-supabase`. Set `BOARD_URL` to the server origin if you use another port.

Choose a [customer example](customer-customization.md) and run its Playwright spec from a second terminal. For example, these tests cover entering a statement credit and assigning a two-person crew on a narrow screen.

```sh
pnpm exec playwright test tests/customer-finance.spec.ts tests/entity-picker-dispatch.spec.ts --workers=1 --trace=off
```

| Area       | Focused command                                                 |
| ---------- | --------------------------------------------------------------- |
| Filters    | `pnpm test:browser filters.spec.ts filter-interactions.spec.ts` |
| Properties | `pnpm test:browser properties-explorer.spec.ts`                 |
| Editor     | `pnpm test:browser editor.spec.ts`                              |
| Timeline   | `pnpm test:browser timeline.spec.ts`                            |
| Inbox      | `pnpm test:browser inbox.spec.ts`                               |

Check both the default and customized versions with a keyboard and at a narrow viewport. For changes that save data, try a denied action, a pending request and a failed save. Confirm the component preserves newer edits when an older request finishes.

For examples that use Stack, follow [Run the Stack examples](../README.md#run-the-stack-examples) to prepare the local services and run the matching integration test.
