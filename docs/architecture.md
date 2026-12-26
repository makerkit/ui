# Decision 1 · editable packages

Keep each private package under components. Install verbatim at packages/kanban, declaring `@kit/ui` at `workspace:*` and React and React DOM peers. Across all eight inspected kits the app uses catalog React, the UI manifest exports ./button and ./badge as TSX, and globals.css (src/styles.css on Start) scans `packages/*/src`. Turbo admits `packages/**` and Void admits `packages/*`. Avoid nested plugins here. Base UI Button ghost and outline and small size work across the compact base-mira Void kits and larger base-nova Next and Start kits. Preserve their own radii, font, focus and colors. No private imports. Resolve editor types through the active app's actual public exports. Copy into independent git snapshots to avoid duplicate React, host cache writes or uncommitted secrets.

Next App Router requires a client entry and a client parent for callbacks. Start has its own route generator. Void mounts pages under the root layout with Vite+ and Worker SSR. Use disposable pages, never include them in plugin files. Use full framework servers first because a standalone harness would miss providers and route transforms.

## Intended consumer

```tsx
<KanbanBoard
  columns={stages.map((stage) => ({ ...stage, items: dealsByStage(stage.id) }))}
  getId={(deal) => deal.id}
  getLabel={(deal) => deal.company}
  renderCard={(deal) => <DealCard deal={deal} />}
  canMove={(deal, to) => deal.editable && allowed(deal, to)}
  onMove={async (move, deal) => {
    const result = await save(move, deal.version);
    if (result.ok) setSnapshot((current) => newer(current, result.snapshot));
    return result.ok ? "accepted" : "rejected";
  }}
/>
```

Use ordered, paged columns so rendering never requires all records. Like Internal Tools RecordBoard, offer a move control, server review, counts and a temporary overlay. Keep links, versions, approval, saved views, calendar dates and table sorting outside. Serialize moves per board, rebase the overlay on fresh props and drop only the overlay on settlement. Use identity anchors, no durable indices. Prefer dnd-kit core sensors, overlay and auto-scroll over RecordBoard native HTML drag (touch limitations) or separate sort contexts per column. Provide equivalent keyboard and touch buttons.

## Live ordering

The drag overlay tracks the pointer. The board projects a proposed move through the same ordering rules as a pending write. Its invisible card reserves the exact rendered height. A dashed outline marks that slot. The pointer is compared to the visible lane’s row midpoints, with a bias toward the gap to make reversing direction easier. Only the inner article slides for 180 ms, keeping collision measurements independent of animation. Reduced motion disables the slide, lift scale and tilt.

A mouse can pick up the non-interactive card surface. Touch uses the grip to preserve native scrolling. The preview updates counts and the example's stage totals while keeping unloaded values in the calculation. Escape discards the projection. Review and persistence start only after drop. Moving between lanes remounts card content, so keep editing state outside the renderer.

## Delivery

Mirror makerkit-next public/r versioned file items. CLI plugins-model owns paths and variants, workspace detects web void before Turbo and reads root major. Both Void kits share one identifier. Validate capabilities before writes. Registry JSON carries file contents, targets and codemodVersion, package.json carries version and dependencies. Local plugins-codemods workflows use pnpm add and install. CLI catalog override is cached for one hour and independent of the username-gated item fetch. Stage download only in an isolated CLI. Its isInstalled checks name and exports, insufficient for partial installs. MCP delegates to check/apply utilities. Base snapshots in node_modules are disposable and apply trusts explicit decisions, even advancing bases on skip. Require reviewed merges and fail closed on missing history.

## Select controls

The scenario and owner filters live in previews/kanban/index.tsx. Plain HTML selects give these small single-choice lists platform keyboard behavior and mobile pickers. They leave the popup, indicator and parts of the sizing to the browser. All four runtime hosts export @kit/ui/select. Internal Tools lacks the separate @kit/ui/native-select export. The playground decision is independent of the shipped package. The shipped move dialog also uses HTML selects inside a native modal so focus and popups stay inside its top layer.
